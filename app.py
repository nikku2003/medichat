from flask import Flask, render_template, request, jsonify
import pickle
import numpy as np
import pandas as pd
import re
import nltk
from nltk.stem import WordNetLemmatizer
import os

nltk.download('wordnet', quiet=True)
nltk.download('omw-1.4', quiet=True)

app = Flask(__name__)

# Load Models and Data
try:
    with open('model/model.pkl', 'rb') as f:
        model = pickle.load(f)
    with open('model/label_encoder.pkl', 'rb') as f:
        le = pickle.load(f)
    with open('model/symptoms.pkl', 'rb') as f:
        symptoms_list = pickle.load(f)
except FileNotFoundError:
    print("Model files not found. Please run train_model.py first.")
    symptoms_list = []

try:
    desc_df = pd.read_csv('data/symptom_description.csv')
    prec_df = pd.read_csv('data/symptom_precaution.csv')
    disease_desc = dict(zip(desc_df['Disease'].str.strip(), desc_df['Description']))
    disease_prec = {}
    for index, row in prec_df.iterrows():
        disease = row['Disease'].strip()
        disease_prec[disease] = [row['Precaution_1'], row['Precaution_2'], row['Precaution_3'], row['Precaution_4']]
except FileNotFoundError:
    disease_desc = {}
    disease_prec = {}

lemmatizer = WordNetLemmatizer()

synonyms = {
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
}

def extract_symptoms(user_text):
    user_text = user_text.lower()
    user_text = re.sub(r'[^\w\s]', '', user_text)
    extracted = []
    
    for key, val in synonyms.items():
        if key in user_text and val not in extracted:
            extracted.append(val)
            
    for sym in symptoms_list:
        clean_sym = sym.replace('_', ' ')
        if clean_sym in user_text and sym not in extracted:
            extracted.append(sym)
            
    return extracted

@app.route('/')
def home():
    clean_symptoms = [{'id': sym, 'name': sym.replace('_', ' ').title()} for sym in symptoms_list]
    return render_template('index.html', symptoms=clean_symptoms)

@app.route('/predict', methods=['POST'])
def predict():
    try:
        data = request.get_json()
        input_type = data.get('type')
        
        extracted_symptoms = []
        if input_type == 'text':
            text = data.get('text')
            extracted_symptoms = extract_symptoms(text)
            if not extracted_symptoms:
                return jsonify({"error": "I couldn't identify any specific symptoms from your message. Please try selecting from the checklist or be more specific."})
        elif input_type == 'checkbox':
            extracted_symptoms = data.get('symptoms')
            if not extracted_symptoms:
                return jsonify({"error": "No symptoms selected."})

        input_vector = np.zeros(len(symptoms_list))
        for sym in extracted_symptoms:
            if sym in symptoms_list:
                index = symptoms_list.index(sym)
                input_vector[index] = 1

        prediction = model.predict([input_vector])
        probabilities = model.predict_proba([input_vector])
        confidence = np.max(probabilities) * 100
        
        disease = le.inverse_transform(prediction)[0].strip()
        
        description = disease_desc.get(disease, "Description not available.")
        precautions = disease_prec.get(disease, ["Consult a doctor."])
        precautions = [p for p in precautions if str(p) != 'nan']

        return jsonify({
            "disease": disease,
            "confidence": round(confidence, 2),
            "extracted_symptoms": [s.replace('_', ' ').title() for s in extracted_symptoms],
            "description": description,
            "precautions": precautions
        })

    except Exception as e:
        return jsonify({"error": str(e)})

if __name__ == '__main__':
    app.run(debug=True, port=5001)
