# Notas para o Claude

- O dono do projeto é ACS e desenvolve pelo celular. Responda em português do Brasil, de forma simples.
- Stack: Vite + React (JS, sem TypeScript), Dexie (IndexedDB), react-router (HashRouter), Capacitor 7 para Android (Android 6+; não subir para 8/9 sem testar em Xiaomi: APK com compileSdk 37 não instalou), vite-plugin-pwa para web.
- Mobile first. Acima de 900px o layout vira desktop (menu lateral). Testar sempre nos dois.
- Privacidade: NÃO adicionar campos como CPF, CNS, telefone ou diagnóstico detalhado. Dados ficam só no aparelho.
- `android/` não é versionado; o APK é gerado no GitHub Actions (`.github/workflows/android.yml`). Plugins Capacitor novos precisam funcionar sem editar arquivos nativos, ou o workflow precisa ser ajustado.
- O APK precisa ser **release** assinado (assembleRelease + zipalign + apksigner, v1+v2). APK debug não instalou no Xiaomi do usuário.
- Mudança no banco: crie `db.version(N+1)` em `src/db.js`, nunca altere a versão existente.
- Antes de commitar: `npm run build` e `npm run lint` precisam passar.
- Ao mudar algo para o usuário, aumente `version` em `package.json`.
