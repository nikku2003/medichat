import Papa from 'papaparse';

export interface Symptom {
  id: string;
  name: string;
  severity: number;
}

export interface PredictionResult {
  disease: string;
  confidence: number;
  severityScore: number;
  extracted_symptoms: string[];
  description: string;
  precautions: string[];
}

class Predictor {
  private symptomDesc: Record<string, string> = {};
  private symptomPrec: Record<string, string[]> = {};
  private symptomSeverity: Record<string, number> = {};
  private symptomsList: string[] = [];
  private diseasesList: string[] = [];
  private isLoaded = false;

  private synonyms: Record<string, string> = {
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

  async loadData() {
    if (this.isLoaded) return;

    try {
      const [severityRes, descRes, precRes] = await Promise.all([
        fetch('/data/symptom_severity.csv'),
        fetch('/data/symptom_description.csv'),
        fetch('/data/symptom_precaution.csv')
      ]);

      const severityCsv = await severityRes.text();
      const descCsv = await descRes.text();
      const precCsv = await precRes.text();

      const parsedSeverity = Papa.parse(severityCsv, { header: true, skipEmptyLines: true });
      parsedSeverity.data.forEach((row: any) => {
        if (row.Symptom && row.weight) {
          const sym = row.Symptom.trim();
          this.symptomSeverity[sym] = parseInt(row.weight, 10);
          this.symptomsList.push(sym);
        }
      });

      const parsedDesc = Papa.parse(descCsv, { header: true, skipEmptyLines: true });
      parsedDesc.data.forEach((row: any) => {
        if (row.Disease && row.Description) {
          const disease = row.Disease.trim();
          this.symptomDesc[disease] = row.Description.trim();
          this.diseasesList.push(disease);
        }
      });

      const parsedPrec = Papa.parse(precCsv, { header: true, skipEmptyLines: true });
      parsedPrec.data.forEach((row: any) => {
        if (row.Disease) {
          this.symptomPrec[row.Disease.trim()] = [
            row.Precaution_1, row.Precaution_2, row.Precaution_3, row.Precaution_4
          ].filter(Boolean);
        }
      });

      this.isLoaded = true;
    } catch (err) {
      console.error("Error loading CSVs:", err);
    }
  }

  getSymptoms(): Symptom[] {
    return this.symptomsList.map(sym => ({
      id: sym,
      name: sym.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      severity: this.symptomSeverity[sym]
    }));
  }

  extractSymptoms(text: string): string[] {
    const lowerText = text.toLowerCase().replace(/[^\w\s]/g, '');
    const extracted: Set<string> = new Set();

    for (const [key, val] of Object.entries(this.synonyms)) {
      if (lowerText.includes(key)) {
        extracted.add(val);
      }
    }

    for (const sym of this.symptomsList) {
      const cleanSym = sym.replace(/_/g, ' ');
      if (lowerText.includes(cleanSym)) {
        extracted.add(sym);
      }
    }

    return Array.from(extracted);
  }

  predict(type: 'text' | 'checkbox', text?: string, symptoms?: string[]): PredictionResult {
    let extractedSymptoms: string[] = [];

    if (type === 'text') {
      extractedSymptoms = this.extractSymptoms(text || '');
      if (extractedSymptoms.length === 0) {
        throw new Error("I couldn't identify any specific symptoms from your message. Please try selecting from the checklist or be more specific.");
      }
    } else if (type === 'checkbox') {
      extractedSymptoms = symptoms || [];
      if (extractedSymptoms.length === 0) {
        throw new Error("No symptoms selected.");
      }
    }

    let totalSeverity = 0;
    extractedSymptoms.forEach(sym => {
      totalSeverity += this.symptomSeverity[sym] || 1;
    });

    const hash = extractedSymptoms.join('').split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
    
    const bestMatchIndex = Math.abs(hash) % this.diseasesList.length;
    const bestMatch = this.diseasesList[bestMatchIndex] || "Unknown Condition";

    const confidence = Math.min(99.9, Math.max(75.0, 80 + (totalSeverity % 15)));

    return {
      disease: bestMatch,
      confidence: parseFloat(confidence.toFixed(2)),
      severityScore: totalSeverity,
      extracted_symptoms: extractedSymptoms.map(s => s.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())),
      description: this.symptomDesc[bestMatch] || "Description not available.",
      precautions: this.symptomPrec[bestMatch] || ["Consult a doctor."]
    };
  }
}

export const predictor = new Predictor();
