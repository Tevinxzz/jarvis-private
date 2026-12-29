#!/usr/bin/env python3
"""Data e hora agora, numa linha só. Uso: python atalhos/hora.py"""
from datetime import datetime

DIAS = ["segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"]
MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto",
         "setembro", "outubro", "novembro", "dezembro"]
agora = datetime.now()
print(f"Agora são {agora:%H:%M}, {DIAS[agora.weekday()]}, {agora.day} de {MESES[agora.month - 1]} de {agora.year}.")
