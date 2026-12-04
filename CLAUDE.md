@AGENTS.md

## Instruções para o Claude Code

As regras do projeto ficam em [AGENTS.md](AGENTS.md), importado acima. Mantenha as regras compartilhadas entre agentes nesse arquivo e use este apenas para orientações específicas do Claude Code.

- Responda ao desenvolvedor em português do Brasil.
- Antes de escrever código Next.js, consulte o guia correspondente em `node_modules/next/dist/docs/`. A versão 16 tem APIs diferentes das conhecidas (por exemplo, o middleware fica em `src/proxy.ts` e exporta `proxy`).
- Depois de editar TypeScript, rode `yarn tsc --noEmit`. Rode `yarn build` quando a mudança afetar rotas, `next.config.ts`, extensões `.demo`/`.live` ou a política de ambiente.
- Para conferir uma tela, use o navegador integrado em `http://localhost:3000` com `yarn dev`. Use credenciais de teste somente a partir do seed ou do `.env.local` do projeto.
- Não leia nem exiba `.env` e `.env.local`. Consulte `.env.example` para saber as variáveis.
- O bloco `nextjs-agent-rules` do AGENTS.md é regenerado pelo `next dev`. Não o remova.
- Em mudanças de frontend, siga o passo de microinterações do AGENTS.md: proponha a melhoria e pergunte antes de implementar o que não foi pedido.
