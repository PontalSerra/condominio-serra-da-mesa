# Leitura local da placa

Os três arquivos públicos são distribuições originais sem alterações. A licença Apache 2.0 está em LICENSE-core.txt.

- tesseract-core-lstm.js e tesseract-core-lstm.wasm vêm do pacote tesseract.js-core 6.1.2, projeto Naptha e colaboradores, compilação LSTM do Tesseract OCR.
- eng.traineddata.gz é o modelo inglês inteiro de 4.0.0_best_int do pacote @tesseract.js-data/eng 1.0.0, distribuição do modelo Tesseract tessdata (Apache 2.0). Usado para caracteres latinos e dígitos de placas.

Para reproduzir, instale essas versões do npm fora do aplicativo e copie os arquivos acima. Confira os hashes em ronda-reconhecer.js e sw.js ao atualizar. Os dois arquivos grandes são preparados só para o coletor. O cache contém apenas o leitor e o modelo público. O worker processa uma foto por vez em memória, sem enviar a foto para análise externa.
