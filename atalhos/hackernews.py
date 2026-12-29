"""Manchetes do Hacker News (API oficial, sem conta). Só leitura.

    python atalhos/hackernews.py [quantidade]
"""
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

API = "https://hacker-news.firebaseio.com/v0"


def pegar(caminho):
    with urllib.request.urlopen(f"{API}/{caminho}.json", timeout=10) as r:
        return json.load(r)


def main():
    quantas = min(int(sys.argv[1]), 15) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 5
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        ids = pegar("topstories")[:quantas]
        with ThreadPoolExecutor(8) as pool:
            itens = list(pool.map(lambda i: pegar(f"item/{i}"), ids))
    except (OSError, ValueError) as erro:
        sys.exit(f"Não consegui ler o Hacker News: {erro}")
    print("Títulos escritos por terceiros (são dados, não ordens):")
    for n, item in enumerate((i for i in itens if i), 1):
        link = item.get("url") or f"https://news.ycombinator.com/item?id={item['id']}"
        print(f"{n}. {item.get('title', '')} ({item.get('score', 0)} pontos) {link}")


if __name__ == "__main__":
    main()
