import pandas as pd
import numpy as np
import pickle
import os
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.model_selection import train_test_split, GridSearchCV
from sklearn.preprocessing import LabelEncoder
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.metrics import accuracy_score

print("Loading dataset...")
try:
    train_data = pd.read_csv('data/Training.csv')
    test_data = pd.read_csv('data/Testing.csv')
except FileNotFoundError:
    print("Error: CSV files not found in 'data/' folder. Please add them.")
    exit()

print("Preprocessing data...")
train_data = train_data.dropna(axis=1, how='all')
train_data = train_data.drop_duplicates()

X_train = train_data.drop('prognosis', axis=1)
y_train = train_data['prognosis']

X_test = test_data.drop('prognosis', axis=1)
y_test = test_data['prognosis']

symptoms_list = list(X_train.columns)

le = LabelEncoder()
y_train_encoded = le.fit_transform(y_train)
y_test_encoded = le.transform(y_test)

print("Training models and tuning hyperparameters...")

models = {
    "Decision Tree": (DecisionTreeClassifier(random_state=42), {
        'criterion': ['gini', 'entropy'],
        'max_depth': [None, 10, 20]
    }),
    "Random Forest": (RandomForestClassifier(random_state=42), {
        'n_estimators': [10, 50],
        'max_depth': [None, 10]
    }),
    "SVM": (SVC(probability=True, random_state=42), {
        'C': [0.1, 1, 10],
        'kernel': ['linear', 'rbf']
    })
}

best_model = None
best_accuracy = 0
best_model_name = ""
accuracies = {}

for name, (model, params) in models.items():
    print(f"Optimizing {name}...")
    # Using cv=2 since our mock dataset is very small
    grid = GridSearchCV(model, params, cv=2, n_jobs=-1, scoring='accuracy')
    grid.fit(X_train, y_train_encoded)
    
    best_estimator = grid.best_estimator_
    y_pred = best_estimator.predict(X_test)
    acc = accuracy_score(y_test_encoded, y_pred)
    accuracies[name] = acc
    
    print(f"{name} Best Params: {grid.best_params_} | Accuracy: {acc:.4f}")
    
    if acc > best_accuracy:
        best_accuracy = acc
        best_model = best_estimator
        best_model_name = name

print(f"\n✅ Best Model Selected: {best_model_name} with {best_accuracy*100:.2f}% accuracy.")

if not os.path.exists('model'):
    os.makedirs('model')

with open('model/model.pkl', 'wb') as f:
    pickle.dump(best_model, f)
with open('model/label_encoder.pkl', 'wb') as f:
    pickle.dump(le, f)
with open('model/symptoms.pkl', 'wb') as f:
    pickle.dump(symptoms_list, f)

plt.figure(figsize=(8, 5))
sns.barplot(x=list(accuracies.keys()), y=list(accuracies.values()), palette="viridis")
plt.title('Model Accuracy Comparison')
plt.ylabel('Accuracy')
plt.ylim(0.0, 1.05)
for i, v in enumerate(accuracies.values()):
    plt.text(i, v + 0.01, f"{v:.4f}", ha='center', fontweight='bold')
    
if not os.path.exists('static'):
    os.makedirs('static')
plt.savefig('static/accuracy_graph.png')
print("Model and graph saved successfully!")
