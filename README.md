# Precificador Shopee

Aplicação com duas telas:
- `/consultora` — subir planilha, definir metas de lucro por produto, gerar código de acesso, painel de status
- `/cliente` — entrar com o código, preencher custo/imposto/Ads, ver lucro e preço sugerido, confirmar

## Já feito
- Banco de dados criado no Supabase (tabelas `clients`, `products`, `variations` — ver `sql/schema.sql`)
- Build testado localmente, sem erros

## O que falta fazer (publicar)

### 1. Subir o código pro GitHub
Dentro desta pasta, no terminal:
```
git init
git add .
git commit -m "primeira versão"
```
Depois, crie um repositório novo em github.com (botão "New repository", pode deixar privado), e rode os comandos que o GitHub mostrar na tela "…or push an existing repository", algo como:
```
git remote add origin https://github.com/SEU-USUARIO/precificador-shopee.git
git branch -M main
git push -u origin main
```

### 2. Conectar no Vercel
1. Entre em vercel.com, clique em **"Add New" → "Project"**
2. Escolha o repositório que você acabou de subir pro GitHub
3. Antes de clicar em "Deploy", abra **"Environment Variables"** e adicione:
   - `NEXT_PUBLIC_SUPABASE_URL` → `https://rmhwzgnbwagmmylzzzjj.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` → a chave publicável que você me passou
4. Clique em **"Deploy"**

Depois disso o Vercel te dá um link público (algo como `precificador-shopee.vercel.app`) — esse é o link que você compartilha com as consultoras e clientes.

## Rodando localmente (opcional, pra testar antes de publicar)
```
npm install
cp .env.local.example .env.local   # já vem com suas chaves preenchidas
npm run dev
```
Abre em `http://localhost:3000`.

## Observação sobre segurança
As políticas do banco (`sql/schema.sql`) liberam leitura/escrita pra quem tiver a chave pública —
a proteção real de acesso é o código de 6 letras gerado pra cada cliente, não uma senha de conta.
Isso é intencional pelo que conversamos, mas vale saber se algum dia quiser evoluir pra autenticação
de verdade (o Supabase tem isso pronto, é só um passo futuro).
