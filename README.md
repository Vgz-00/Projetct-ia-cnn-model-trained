# Classificador de Soja

Projeto com uma API Node.js + PyTorch e um front integrado para enviar uma imagem da soja e receber a etapa prevista pelo modelo.

## Como rodar

1. Instale as dependencias do Node:

```bash
npm install
```

2. Instale as dependencias do Python:

```bash
python -m pip install -r requirements.txt
```

3. Garanta que o modelo esteja em:

```txt
models_saved/model.pth
```

4. Inicie o projeto:

```bash
npm start
```

5. Abra no navegador:

```txt
http://localhost:3000
```

## O que o front faz

- faz upload de imagem por clique ou arrastar e soltar
- mostra preview da imagem antes do envio
- exibe a classe prevista, a confianca e as 3 melhores probabilidades

## Endpoint

```txt
POST /infer
```

Campo esperado no `multipart/form-data`:

```txt
image
```
