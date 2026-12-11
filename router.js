
const express = require('express');
const router = express.Router();

const API_URL = 'https://dummyjson.com/products';

const CAMPOS = 'id,title,description,price,category,stock,thumbnail';

// Seleciona somente os atributos solicitados
function selecionarProdutos(produtos) {
    return produtos.map(produto => ({
        id: produto.id,
        titulo: produto.title,
        descricao: produto.description,
        preco: produto.price,
        categoria: produto.category,
        estoque: produto.stock,
        imagem: produto.thumbnail
    }));
}

// Consulta os produtos na API externa
async function consultarAPI(url) {
    const resposta = await fetch(url);

    if (!resposta.ok) {
        const erro = new Error('Erro ao consultar a API externa.');
        erro.status = resposta.status;
        throw erro;
    }

    return await resposta.json();
}

// Obtém os produtos considerando os filtros
async function obterProdutos(nome, categoria) {
    let url;

    // Quando os dois filtros são utilizados
    if (nome && categoria) {
        url = `${API_URL}?limit=0&select=${CAMPOS}`;
    }
    // Pesquisa somente pelo nome
    else if (nome) {
        url = `${API_URL}/search?q=${encodeURIComponent(nome)}&limit=0&select=${CAMPOS}`;
    }
    // Filtra somente pela categoria
    else if (categoria) {
        url = `${API_URL}/category/${encodeURIComponent(categoria)}?limit=0&select=${CAMPOS}`;
    }
    // Consulta todos os produtos
    else {
        url = `${API_URL}?limit=0&select=${CAMPOS}`;
    }

    const dados = await consultarAPI(url);

    let produtos = dados.products;

    // Combinação dos filtros
    if (nome) {
        produtos = produtos.filter(produto =>
            produto.title.toLowerCase().includes(nome.toLowerCase())
        );
    }

    if (categoria) {
        produtos = produtos.filter(produto =>
            produto.category.toLowerCase() === categoria.toLowerCase()
        );
    }

    return produtos;
}

// Validação dos parâmetros de paginação e ordenação
function validarParametros(query) {
    const { page = '1', limit = '10', ordenarPor, ordem = 'asc' } = query;

    if (!/^[1-9]\d*$/.test(String(page))) {
        return 'O parâmetro page deve ser um número inteiro positivo.';
    }

    if (!/^[1-9]\d*$/.test(String(limit)) || Number(limit) > 100) {
        return 'O parâmetro limit deve ser entre 1 e 100.';
    }

    if (ordenarPor && !['titulo', 'preco'].includes(ordenarPor)) {
        return 'Ordenação inválida. Utilize titulo ou preco.';
    }

    if (!['asc', 'desc'].includes(ordem)) {
        return 'A ordem deve ser asc ou desc.';
    }

    return null;
}

// Processa filtros, ordenação e paginação
async function listarProdutos(req, res) {
    try {
        const erroValidacao = validarParametros(req.query);

        if (erroValidacao) {
            return res.status(400).json({
                erro: erroValidacao
            });
        }

        const {
            page = '1',
            limit = '10',
            ordenarPor,
            ordem = 'asc',
            categoria,
            nome
        } = req.query;

        if (nome !== undefined && (!nome.trim() || nome.length > 100)) {
            return res.status(400).json({
                erro: 'O nome deve possuir entre 1 e 100 caracteres.'
            });
        }

        if (categoria !== undefined &&
            (!categoria.trim() || categoria.length > 100)) {
            return res.status(400).json({
                erro: 'Categoria inválida.'
            });
        }

        const pagina = Number(page);
        const quantidade = Number(limit);

        let produtos = await obterProdutos(nome, categoria);

        // Ordenação
        if (ordenarPor) {
            produtos.sort((a, b) => {
                let comparacao;

                if (ordenarPor === 'titulo') {
                    comparacao = a.title.localeCompare(b.title);
                } else {
                    comparacao = a.price - b.price;
                }

                return ordem === 'asc' ? comparacao : -comparacao;
            });
        }

        // Paginação
        const total = produtos.length;
        const totalPaginas = Math.ceil(total / quantidade);
        const inicio = (pagina - 1) * quantidade;

        const produtosPaginados = produtos.slice(
            inicio,
            inicio + quantidade
        );

        return res.status(200).json({
            pagina: pagina,
            limite: quantidade,
            total: total,
            totalPaginas: totalPaginas,
            proximaPagina: pagina < totalPaginas ? pagina + 1 : null,
            paginaAnterior: pagina > 1 && pagina <= totalPaginas
                ? pagina - 1
                : null,
            produtos: selecionarProdutos(produtosPaginados)
        });

    } catch (erro) {
        console.error(erro.message);

        return res.status(erro.status || 502).json({
            erro: 'Não foi possível consultar os produtos.',
            mensagem: erro.message
        });
    }
}

// IMPORTANTE: rotas específicas antes da rota com :id

// GET /api/produtos/buscar?nome=phone
router.get('/produtos/buscar', async (req, res) => {
    if (typeof req.query.nome !== 'string') {
        return res.status(400).json({
            erro: 'Informe o parâmetro nome.'
        });
    }

    return listarProdutos(req, res);
});

// GET /api/categorias
router.get('/categorias', async (req, res) => {
    try {
        const dados = await consultarAPI(
            `${API_URL}/category-list`
        );

        return res.status(200).json({
            total: dados.length,
            categorias: dados
        });

    } catch (erro) {
        return res.status(erro.status || 502).json({
            erro: 'Não foi possível consultar as categorias.'
        });
    }
});

// GET /api/produtos/:id
router.get('/produtos/:id', async (req, res) => {
    try {
        const id = req.params.id;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                erro: 'O ID deve ser um número inteiro positivo.'
            });
        }

        const dados = await consultarAPI(
            `${API_URL}/${id}?select=${CAMPOS}`
        );

        return res.status(200).json(
            selecionarProdutos([dados])[0]
        );

    } catch (erro) {
        if (erro.status === 404) {
            return res.status(404).json({
                erro: 'Produto não encontrado.'
            });
        }

        return res.status(erro.status || 502).json({
            erro: 'Não foi possível consultar o produto.'
        });
    }
});

// GET /api/produtos
// Também aceita filtros, ordenação e paginação
router.get('/produtos', (req, res) => {
    return listarProdutos(req, res);
});

module.exports = router;
