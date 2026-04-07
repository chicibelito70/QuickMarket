import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Camera, Loader2, AlertTriangle } from 'lucide-react';

interface CameraScannerProps {
  onScan: (code: string) => void;
  onClose: () => void;
}

const SCANNER_ID = 'qm-camera-scanner-region';

const CameraScanner: React.FC<CameraScannerProps> = ({ onScan, onClose }) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [status, setStatus] = useState<'starting' | 'active' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState('');
  const hasScanned = useRef(false);

  useEffect(() => {
    let scanner: Html5Qrcode | null = null;

    const startScanner = async () => {
      try {
        scanner = new Html5Qrcode(SCANNER_ID);
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: 'environment' }, // rear camera
          {
            fps: 15,
            qrbox: { width: 260, height: 180 },
            aspectRatio: 1.5,
          },
          (decodedText) => {
            if (hasScanned.current) return;
            hasScanned.current = true;
            onScan(decodedText);
            stopScanner(scanner!);
          },
          () => { /* scanning frame errors — ignore */ }
        );

        setStatus('active');
      } catch (err: any) {
        setStatus('error');
        const msg = err?.message || '';
        if (msg.includes('Permission') || msg.includes('permission')) {
          setErrorMsg('Permiso de cámara denegado. Permítelo en la configuración del navegador.');
        } else if (msg.includes('NotFound') || msg.includes('device')) {
          setErrorMsg('No se encontró ninguna cámara en este dispositivo.');
        } else {
          setErrorMsg('No se pudo iniciar la cámara. Intenta de nuevo.');
        }
      }
    };

    const stopScanner = async (s: Html5Qrcode) => {
      try {
        if (s.isScanning) await s.stop();
        s.clear();
      } catch (_) { /* ignore */ }
    };

    startScanner();

    return () => {
      if (scanner) stopScanner(scanner);
    };
  }, [onScan]);

  const handleClose = async () => {
    const s = scannerRef.current;
    if (s) {
      try { if (s.isScanning) await s.stop(); s.clear(); } catch (_) { /* ignore */ }
    }
    onClose();
  };

  return (
    // Backdrop
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      {/* Modal card */}
      <div className="relative w-[340px] max-w-[95vw] bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-slate-700 animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <Camera size={18} className="text-primary-400" />
            <span className="text-sm font-bold text-white">Escanear con Cámara</span>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scanner region */}
        <div className="relative bg-black">
          {/* html5-qrcode mounts its video here */}
          <div id={SCANNER_ID} className="w-full" />

          {/* Animated laser line — shown only when active */}
          {status === 'active' && (
            <div className="absolute inset-0 pointer-events-none flex flex-col justify-center items-center">
              {/* corner marks */}
              <div className="absolute top-10 left-10 w-8 h-8 border-t-2 border-l-2 border-primary-400 rounded-tl-sm" />
              <div className="absolute top-10 right-10 w-8 h-8 border-t-2 border-r-2 border-primary-400 rounded-tr-sm" />
              <div className="absolute bottom-10 left-10 w-8 h-8 border-b-2 border-l-2 border-primary-400 rounded-bl-sm" />
              <div className="absolute bottom-10 right-10 w-8 h-8 border-b-2 border-r-2 border-primary-400 rounded-br-sm" />
              {/* laser line */}
              <div className="w-[60%] h-0.5 bg-primary-400/80 rounded-full animate-scan-line shadow-[0_0_8px_2px] shadow-primary-400/60" />
            </div>
          )}

          {/* Loading state */}
          {status === 'starting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60">
              <Loader2 size={32} className="animate-spin text-primary-400" />
              <span className="text-slate-300 text-sm font-medium">Iniciando cámara...</span>
            </div>
          )}

          {/* Error state */}
          {status === 'error' && (
            <div className="py-12 px-6 flex flex-col items-center gap-3 text-center">
              <AlertTriangle size={36} className="text-amber-400" />
              <p className="text-white font-bold text-sm">No se pudo iniciar la cámara</p>
              <p className="text-slate-400 text-xs">{errorMsg}</p>
            </div>
          )}
        </div>

        {/* Footer hint */}
        {status === 'active' && (
          <div className="px-4 py-3 text-center">
            <p className="text-slate-400 text-xs">Apunta al código de barras o QR del producto</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CameraScanner;
