# ACS Acompanha

App para o Agente Comunitário de Saúde acompanhar as famílias do seu território.

- **Casos "até resolver"** (vacina atrasada, exame pendente, ferida…): acompanhados até serem marcados como resolvidos.
- **Acompanhamentos permanentes** (hipertensão, diabetes, gestante, acamado…): revisita periódica automática.
- **Cuidados sugeridos por idade**: recém-nascido, criança, adolescente, adulto e idoso.
- **Alerta de proximidade**: avisa quando você chega perto de uma casa com visita pendente.
- **Poucos dados sensíveis**: só nome simples, endereço e data de nascimento. Sem CPF/CNS.
- **Dados só no aparelho** (offline). Backup manual em Ajustes.

Funciona como **APK Android** e também no **navegador** (celular ou computador).

## Como instalar no Android

1. Abra a página **Releases** do repositório (ou `…/releases/latest`).
2. Baixe o arquivo `ACS-Acompanha-….apk`.
3. Abra o arquivo pelo app **Arquivos → Downloads** (não pelo botão "Abrir" do navegador) e permita "instalar apps desta fonte".
4. Ao ligar o alerta, permita a localização **"Permitir o tempo todo"** e as notificações.

Novas versões instalam por cima da antiga, sem perder os dados.

## Versão web

Publicada automaticamente em `https://<seu-usuario>.github.io/acs-acompanha/`.
Ative uma única vez em **Settings → Pages → Source: GitHub Actions**.
No celular, use "Adicionar à tela inicial". No navegador, o alerta de proximidade só funciona com a página aberta.

> Os dados da versão web e do APK são separados (cada um guarda no próprio aparelho/navegador). Use Exportar/Importar backup para levar de um para o outro.

## Como funciona a nuvem

- Cada alteração na branch `main` dispara:
  - `.github/workflows/android.yml` → compila o APK e publica em Releases;
  - `.github/workflows/web.yml` → publica o site no GitHub Pages.
- A pasta `android/` não fica no repositório: é gerada pelo Capacitor durante o build.
- `android-config/debug.keystore` é a chave usada para assinar o APK, mantida fixa para que as atualizações instalem por cima.

## Desenvolvimento

```bash
npm install
npm run dev
```

Estrutura:

| Arquivo | O que faz |
|---|---|
| `src/db.js` | Banco local (IndexedDB/Dexie), visitas, backup |
| `src/saude.js` | Faixas etárias, cuidados sugeridos, condições crônicas e periodicidade |
| `src/geo.js` | Localização, alerta de proximidade (segundo plano no APK) |
| `src/components.jsx` | Formulários e componentes |
| `src/pages/` | Telas: Hoje, Famílias, Domicílio, Pessoa, Casos, Ajustes |

As recomendações em `src/saude.js` são referências gerais: ajuste conforme o protocolo da sua UBS.
