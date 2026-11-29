import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Camera, Loader2, AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react';

interface CameraScannerProps {
  onScan: (code: string) => void;
  onClose: () => void;
}

const SCANNER_ID = 'qm-camera-scanner-region';

const CameraScanner: React.FC<CameraScannerProps> = ({ onScan, onClose }) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [status, setStatus] = useState<'starting' | 'active' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState('');
  const [isInsecure, setIsInsecure] = useState(false);
  const hasScanned = useRef(false);

  // Guardamos los callbacks en refs para que la cámara no se reinicie
  // cada vez que el componente padre se vuelve a renderizar.
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onScanRef.current = onScan;
    onCloseRef.current = onClose;
  });

  const stopScanner = useCallback(async (s: Html5Qrcode) => {
    try {
      if (s.isScanning) await s.stop();
      s.clear();
    } catch (_) { /* ignore */ }
  }, []);

  const handleClose = useCallback(async () => {
    if (scannerRef.current) {
      await stopScanner(scannerRef.current);
    }
    onCloseRef.current();
  }, [stopScanner]);

  const startScanner = useCallback(async () => {
    setStatus('starting');
    setErrorMsg('');
    setIsInsecure(false);

    // 1. Check for Secure Context (HTTPS)
    // Most mobile browsers block camera access in non-secure contexts.
    if (!window.isSecureContext && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      setIsInsecure(true);
      setStatus('error');
      setErrorMsg('La cámara requiere una conexión segura (HTTPS) en dispositivos móviles.');
      return;
    }

    // Small delay to ensure the DOM element is fully rendered and the browser is ready
    await new Promise(resolve => setTimeout(resolve, 450));

    try {
      // Cleanup previous instance if any
      if (scannerRef.current) {
        await stopScanner(scannerRef.current);
      }

      const scanner = new Html5Qrcode(SCANNER_ID);
      scannerRef.current = scanner;

      const config = {
        fps: 15,
        qrbox: { width: 260, height: 180 },
        aspectRatio: 1.5,
        // Use native browser BarcodeDetector if available for better performance
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: true
        }
      };

      const onScanSuccess = (decodedText: string) => {
        if (hasScanned.current) return;
        hasScanned.current = true;
        onScanRef.current(decodedText);
        handleClose();
      };

      const onScanFailure = () => { /* ignore frame errors */ };

      try {
        // Try with rear camera first
        await scanner.start({ facingMode: "environment" }, config, onScanSuccess, onScanFailure);
      } catch (err) {
        console.warn("Retrying with default camera due to failure:", err);
        // Fallback: Try to get all cameras and pick the first one
        const cameras = await Html5Qrcode.getCameras();
        if (cameras && cameras.length > 0) {
          await scanner.start(cameras[0].id, config, onScanSuccess, onScanFailure);
        } else {
          throw err; // Re-throw if no cameras found at all
        }
      }

      setStatus('active');
    } catch (err) {
      console.error("Scanner Error:", err);
      setStatus('error');
      const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
      if (msg.includes('Permission') || msg.includes('permission')) {
        setErrorMsg('Permiso de cámara denegado. Permítelo en la configuración del navegador.');
      } else if (msg.includes('NotFound') || msg.includes('device')) {
        setErrorMsg('No se encontró ninguna cámara en este dispositivo.');
      } else {
        setErrorMsg(msg || 'No se pudo iniciar la cámara. Intenta de nuevo.');
      }
    }
  }, [stopScanner, handleClose]);

  useEffect(() => {
    startScanner();
    return () => {
      if (scannerRef.current) stopScanner(scannerRef.current);
    };
  }, [startScanner, stopScanner]);

  return (
    // Backdrop
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-md animate-in fade-in duration-300"
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      {/* Modal card */}
      <div className="relative w-[360px] max-w-[95vw] bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-700/50 animate-in zoom-in-95 duration-300">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/50 bg-slate-800/50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary-500/10 flex items-center justify-center">
              <Camera size={18} className="text-primary-400" />
            </div>
            <span className="text-sm font-bold text-white tracking-tight">Escanear Producto</span>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-slate-700 transition-all active:scale-95"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scanner region */}
        <div className="relative bg-black aspect-[4/3] flex flex-col items-center justify-center overflow-hidden">
          {/* html5-qrcode mounts its video here */}
          <div id={SCANNER_ID} className="w-full h-full object-cover" />

          {/* Animated laser line — shown only when active */}
          {status === 'active' && (
            <div className="absolute inset-0 pointer-events-none flex flex-col justify-center items-center">
              {/* corner marks */}
              <div className="absolute top-8 left-8 w-10 h-10 border-t-2 border-l-2 border-primary-400 rounded-tl-lg" />
              <div className="absolute top-8 right-8 w-10 h-10 border-t-2 border-r-2 border-primary-400 rounded-tr-lg" />
              <div className="absolute bottom-8 left-8 w-10 h-10 border-b-2 border-l-2 border-primary-400 rounded-bl-lg" />
              <div className="absolute bottom-8 right-8 w-10 h-10 border-b-2 border-r-2 border-primary-400 rounded-br-lg" />
              
              {/* laser line */}
              <div className="w-[70%] h-0.5 bg-primary-400/80 rounded-full animate-scan-line shadow-[0_0_12px_3px] shadow-primary-400/50" />
            </div>
          )}

          {/* Loading state */}
          {status === 'starting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900">
              <div className="relative">
                <Loader2 size={40} className="animate-spin text-primary-500" />
                <div className="absolute inset-0 blur-lg bg-primary-500/20 animate-pulse" />
              </div>
              <span className="text-slate-400 text-sm font-medium">Iniciando cámara...</span>
            </div>
          )}

          {/* Error state */}
          {status === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 bg-slate-900 text-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center mb-2">
                {isInsecure ? (
                  <ShieldAlert size={36} className="text-amber-500" />
                ) : (
                  <AlertTriangle size={36} className="text-amber-500" />
                )}
              </div>
              <div className="space-y-1">
                <p className="text-white font-bold">Error de cámara</p>
                <p className="text-slate-400 text-xs leading-relaxed max-w-[200px] mx-auto">
                  {errorMsg}
                </p>
              </div>
              
              <button
                onClick={() => startScanner()}
                className="mt-2 flex items-center gap-2 px-5 py-2.5 bg-primary-600 hover:bg-primary-500 text-white text-xs font-bold rounded-xl transition-all active:scale-95 shadow-lg shadow-primary-900/20"
              >
                <RefreshCw size={14} />
                Reintentar
              </button>
            </div>
          )}
        </div>

        {/* Footer hint */}
        <div className="px-5 py-4 bg-slate-800/30 text-center">
          <p className="text-slate-400 text-[10px] uppercase tracking-widest font-semibold flex items-center justify-center gap-2">
             Alinea el código dentro del recuadro
          </p>
        </div>
      </div>
    </div>
  );
};

export default CameraScanner;

