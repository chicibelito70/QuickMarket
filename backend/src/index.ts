import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { supabase } from './lib/supabase';

import salesRoutes from './routes/salesRoutes';
import employeesRoutes from './routes/employeesRoutes';
import cashRoutes from './routes/cashRoutes';
import purchasesRoutes from './routes/purchasesRoutes';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

// Routes
app.use('/api/sales', salesRoutes);
app.use('/api/employees', employeesRoutes);
app.use('/api/cash', cashRoutes);
app.use('/api/purchases', purchasesRoutes);

app.get('/', (req, res) => {
  res.send('QuickMarket API is running. Health check at /health');
});

// Basic health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});


// Manejador de errores global para evitar fugas de información
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ 
    message: 'Ha ocurrido un error interno en el servidor',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Consulte con el administrador'

// Catch-all Error Handling Middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  const isProduction = process.env.NODE_ENV === 'production';
  console.error('Unhandled Server Error:', isProduction ? err.message : err);
  
  res.status(err.status || 500).json({ 
    error: 'Ocurrió un error en el servidor.',
    message: isProduction ? undefined : err.message

  });
});

app.listen(Number(port), '0.0.0.0', () => {
  console.log(`🚀 QuickMarket Backend running at http://0.0.0.0:${port}`);
});
