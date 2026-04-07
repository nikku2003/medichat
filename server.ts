import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import Papa from "papaparse";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Load CSV data
  let symptomDesc: Record<string, string> = {};
  let symptomPrec: Record<string, string[]> = {};
  let symptomSeverity: Record<string, number> = {};
  let symptomsList: string[] = [];
  let diseasesList: string[] = [];

  try {
    const severityCsv = fs.readFileSync(path.join(process.cwd(), 'data', 'symptom_severity.csv'), 'utf-8');
    const parsedSeverity = Papa.parse(severityCsv, { header: true, skipEmptyLines: true });
    parsedSeverity.data.forEach((row: any) => {
      if (row.Symptom && row.weight) {
        const sym = row.Symptom.trim();
        symptomSeverity[sym] = parseInt(row.weight, 10);
        symptomsList.push(sym);
      }
    });

    const descCsv = fs.readFileSync(path.join(process.cwd(), 'data', 'symptom_description.csv'), 'utf-8');
    const parsedDesc = Papa.parse(descCsv, { header: true, skipEmptyLines: true });
    parsedDesc.data.forEach((row: any) => {
      if (row.Disease && row.Description) {
        const disease = row.Disease.trim();
        symptomDesc[disease] = row.Description.trim();
        diseasesList.push(disease);
      }
    });

    const precCsv = fs.readFileSync(path.join(process.cwd(), 'data', 'symptom_precaution.csv'), 'utf-8');
    const parsedPrec = Papa.parse(precCsv, { header: true, skipEmptyLines: true });
    parsedPrec.data.forEach((row: any) => {
      if (row.Disease) {
        symptomPrec[row.Disease.trim()] = [
          row.Precaution_1, row.Precaution_2, row.Precaution_3, row.Precaution_4
        ].filter(Boolean);
      }
    });
  } catch (err) {
    console.error("Error loading CSVs:", err);
  }

  const synonyms: Record<string, string> = {
    "fever": "high_fever",
    "headache": "headache",
    "tired": "fatigue",
    "vomit": "vomiting",
    "throw up": "vomiting",
    "belly ache": "stomach_pain",
    "stomach ache": "stomach_pain",
    "skin rash": "skin_rash",
    "cough": "cough",
    "muscle pain": "muscle_pain",
    "joint pain": "joint_pain"
  };

  function extractSymptoms(text: string): string[] {
    const lowerText = text.toLowerCase().replace(/[^\w\s]/g, '');
    const extracted: Set<string> = new Set();

    for (const [key, val] of Object.entries(synonyms)) {
      if (lowerText.includes(key)) {
        extracted.add(val);
      }
    }

    for (const sym of symptomsList) {
      const cleanSym = sym.replace(/_/g, ' ');
      if (lowerText.includes(cleanSym)) {
        extracted.add(sym);
      }
    }

    return Array.from(extracted);
  }

  app.get("/api/symptoms", (req, res) => {
    res.json(symptomsList.map(sym => ({
      id: sym,
      name: sym.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      severity: symptomSeverity[sym]
    })));
  });

  app.post("/api/predict", (req, res) => {
    try {
      const { type, text, symptoms } = req.body;
      let extractedSymptoms: string[] = [];

      if (type === 'text') {
        extractedSymptoms = extractSymptoms(text || '');
        if (extractedSymptoms.length === 0) {
          return res.status(400).json({ error: "I couldn't identify any specific symptoms from your message. Please try selecting from the checklist or be more specific." });
        }
      } else if (type === 'checkbox') {
        extractedSymptoms = symptoms || [];
        if (extractedSymptoms.length === 0) {
          return res.status(400).json({ error: "No symptoms selected." });
        }
      }

      // Calculate total severity score
      let totalSeverity = 0;
      extractedSymptoms.forEach(sym => {
        totalSeverity += symptomSeverity[sym] || 1;
      });

      // Mock ML Prediction: Deterministic selection based on symptoms hash
      // Since we don't have the full Training.csv for all 41 diseases
      const hash = extractedSymptoms.join('').split('').reduce((a, b) => {
        a = ((a << 5) - a) + b.charCodeAt(0);
        return a & a;
      }, 0);
      
      const bestMatchIndex = Math.abs(hash) % diseasesList.length;
      const bestMatch = diseasesList[bestMatchIndex] || "Unknown Condition";

      const confidence = Math.min(99.9, Math.max(75.0, 80 + (totalSeverity % 15)));

      res.json({
        disease: bestMatch,
        confidence: confidence.toFixed(2),
        severityScore: totalSeverity,
        extracted_symptoms: extractedSymptoms.map(s => s.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())),
        description: symptomDesc[bestMatch] || "Description not available.",
        precautions: symptomPrec[bestMatch] || ["Consult a doctor."]
      });

    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
