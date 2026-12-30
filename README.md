# Escala Estação

Aplicativo web instalável (PWA) de escala e saldo de folgas dos agentes de estação.
Funciona em Android e iOS pelo navegador, sem conta e sem servidor: os dados ficam
salvos somente no aparelho de cada pessoa.

Tipologias 1–5 + Adv, padrões de 28 dias, base 27/01/2024.

## Regras do saldo

- Folga, feriado, ponto facultativo e abono entram inteiros e podem ser
  utilizados de forma integral (1) ou pela metade (0,5). Nunca 0,75.
- TRE é cadastrado e utilizado somente em quantidade inteira.
- Abonos não são concedidos automaticamente: cadastre a quantidade real do ano.
  Saldo de ano anterior não é apagado automaticamente; em dezembro o app avisa
  se houver abono perto de vencer.
- Cada lançamento do extrato pode ser apagado individualmente (não há
  "apagar tudo"). Apagar uma utilização devolve o saldo.

## Dados e backup

Os dados ficam em `localStorage` com chave própria desta área
(`escala:estacao:v2`), separados do outro
sistema mesmo no mesmo domínio. Em **Configurações** dá para exportar/importar
backup em arquivo, compartilhar o link/QR Code, instalar o aplicativo, escolher
o posto de trabalho (estação cadastrada pelo usuário, com os agentes por
tipologia), a tipologia e o tamanho da fonte.

Na primeira abertura, dados antigos da chave `saldoFolgas` são migrados para a chave nova sem apagar a chave antiga. Abonos antigos usados são migrados como crédito igual ao já utilizado; corrija em 'Cadastrar abonos do ano' para a quantidade real recebida.

## Desenvolvimento

Site estático (HTML/CSS/JS), publicado via GitHub Pages. A base é comum aos dois
sistemas; o que muda por área fica em `config.js` (tipologias, padrões, base,
link) e nas cores de `style.css`.

Testes da lógica: `node tests/logic.test.js`
