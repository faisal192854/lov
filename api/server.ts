import express from "express";
import cors from "cors";
import apiRoutes from "../src/backend/api";

const app = express();

app.set('trust proxy', 1);

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin']
}));

app.use(express.json());

// In Vercel, the path might include /api or might be rewritten
// We use a wildcard approach to mount the routes correctly
app.use("/api", apiRoutes);
app.use("/", apiRoutes);

export default app;
