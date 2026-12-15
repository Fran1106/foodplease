#!/usr/bin/env bash
# Semana 11: comando de build del backend en Render (equivale a los pasos del tutorial
# de Heroku: dependencias, estáticos, migraciones, datos de ejemplo y administrador).
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate --noinput
python manage.py preparar_demo
