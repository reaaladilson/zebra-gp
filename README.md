# Zebra GP

## Executar no computador
1. Instale o Node.js 18 ou superior (nodejs.org).
2. Nesta pasta (todos os ficheiros ficam juntos, sem subpastas): `npm install` e depois `npm start`.
3. Abra http://localhost:3000. Para testar sozinho, use duas janelas visíveis lado a lado.
4. Telemóvel na mesma rede Wi-Fi: abra http://IP-DO-COMPUTADOR:3000

## Publicar online (ex.: Render.com)
1. Envie a pasta para um repositório no GitHub (sem `node_modules`).
2. No Render: New > Web Service > escolha o repositório.
3. Build command: `npm install`. Start command: `npm start`.
4. Partilhe o endereço https gerado.

Confirme as condições do plano gratuito: costuma adormecer sem uso e apagar ficheiros ao reiniciar,
o que zera o `ranking.json`. Para manter a classificação, use um disco persistente
(variável `RANK_FILE`) ou uma base de dados. Use uma única instância do servidor.

## Jogar
PC: WASD ou setas. Telemóvel: botões no ecrã (deitado é melhor).

## Limitações desta versão
A física corre no cliente: o servidor valida checkpoints, mas não impede batota avançada.
A classificação identifica o jogador pelo navegador, sem contas.
