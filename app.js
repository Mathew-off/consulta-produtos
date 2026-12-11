
const express = require('express');
const router = require('./router');

const app = express();
const PORT = 3000;

app.use(express.json());

app.use('/api', router);

app.get('/', (req, res) => {
    res.status(200).json({
        mensagem: 'API de consulta de produtos funcionando!'
    });
});

app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
});
