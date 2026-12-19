# Identidade visual do Pontal da Serra

A marca principal acompanha faturas, recibos e relatórios. A clássica e sua assinatura horizontal identificam documentos institucionais. O selo circular aparece na carteirinha. O manual em PDF e o pacote com arquivos PNG e SVG ficam disponíveis em Mais → Configurações → Identidade visual.

## Histórico do ícone

- **Versão inicial** — tucunaré com fundo escuro. Conservar os arquivos com sufixo `-v0314` e a reprodução em 512 px no pacote de marcas.
- **1ª revisão** — fundo marfim e símbolo em três cores, publicada na versão 0.3.99 de 19/12/2026. A matriz atual é `pontal-icone.png`. Os arquivos instaláveis levam o sufixo `-v0399`.

Uma nova revisão recebe outro sufixo. Manter as versões anteriores, atualizar o histórico do manual e do pacote e conferir as referências no HTML, no manifesto e no cache. A arte da canoa permanece no convite. O tucunaré sobre o lago identifica a abertura e a instalação opcional por lago.html. A matriz pontal-lago.png origina os tamanhos de 180, 192 e 512 px. O arquivo da abertura também está na pasta Histórico do ZIP.

Para gerar os tamanhos atuais use `npm run build:identity`. O Estatuto usa a assinatura horizontal. As versões JPEG de 848 × 204 px usadas pelo gerador de documentos ficam incorporadas em `marca-documentos.js` para uso local.
