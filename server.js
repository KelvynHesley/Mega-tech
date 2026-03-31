require('dotenv').config();
const express = require('express');
const app = express();
const port = process.env.PORT || 3000;

// Importações
const { upload, uploadImageToAzure } = require('./azureBlob');
const { 
    inicializarTabelas, cadastrarProduto, listarProdutos, excluirProduto, buscarProduto, atualizarProduto, 
    cadastrarCliente, listarClientes, excluirCliente, buscarCliente, atualizarCliente, 
    listarHistoricoCliente, realizarCheckout 
} = require('./azureTable');

app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

inicializarTabelas().then(() => {
    console.log("Banco de dados sincronizado com sucesso.");
}).catch((erro) => console.error("Erro ao iniciar as tabelas:", erro));


// ====== ROTAS GET ======
app.get('/', async (req, res) => {
    try {
        const filtros = {
            marca: req.query.marca || '',
            modelo: req.query.modelo || '',
            preco: req.query.preco || ''
        };
        const produtos = await listarProdutos(filtros);
        res.render('index', { produtos, filtros }); 
    } catch (error) {
        res.status(500).send("Erro ao carregar os equipamentos.");
    }
});

app.get('/teste-upload', (req, res) => res.render('teste-upload'));
app.get('/cadastro-produto', (req, res) => res.render('cadastro-produto'));
app.get('/cadastro-cliente', (req, res) => res.render('cadastro-cliente'));

app.get('/editar-produto', async (req, res) => {
    try {
        const produto = await buscarProduto(req.query.marca, req.query.modelo);
        res.render('editar-produto', { produto });
    } catch (error) {
        res.status(500).send("Erro ao buscar os dados do equipamento.");
    }
});

app.get('/clientes', async (req, res) => {
    try {
        const clientes = await listarClientes();
        res.render('clientes', { clientes });
    } catch (error) {
        res.status(500).send("Erro ao carregar a lista de clientes.");
    }
});

app.get('/editar-cliente', async (req, res) => {
    try {
        const cliente = await buscarCliente(req.query.email);
        res.render('editar-cliente', { cliente });
    } catch (error) {
        res.status(500).send("Erro ao buscar cliente.");
    }
});

// NOVA ROTA: Histórico do Cliente
app.get('/historico-cliente', async (req, res) => {
    try {
        const email = req.query.email;
        const historico = await listarHistoricoCliente(email);
        res.render('historico-cliente', { email, historico });
    } catch (error) {
        res.status(500).send("Erro ao carregar histórico.");
    }
});

// NOVA ROTA: Tela de Checkout
app.get('/checkout', async (req, res) => {
    try {
        const produto = await buscarProduto(req.query.marca, req.query.modelo);
        res.render('checkout', { produto });
    } catch (error) {
        res.status(500).send("Erro ao abrir checkout.");
    }
});


// ====== ROTAS POST ======
app.post('/excluir-produto', async (req, res) => {
    try {
        await excluirProduto(req.body.marca, req.body.modelo);
        res.redirect('/');
    } catch (error) {
        res.status(500).send("Erro ao excluir o equipamento.");
    }
});

app.post('/editar-produto', async (req, res) => {
    try {
        const produtoAtualizado = {
            marca: req.body.marca,
            modelo: req.body.modelo,
            valor: parseFloat(req.body.valor),
            quantidade: parseInt(req.body.quantidade)
        };
        await atualizarProduto(produtoAtualizado);
        res.redirect('/');
    } catch (error) {
        res.status(500).send("Erro ao salvar as edições.");
    }
});

app.post('/teste-upload', upload.single('fotoProduto'), async (req, res) => {
    try {
        const imageUrl = await uploadImageToAzure(req.file);
        res.send(`<h1>Upload Concluído! URL: ${imageUrl}</h1>`);
    } catch (error) {
        res.status(500).send('Erro no upload.');
    }
});

app.post('/cadastro-produto', upload.single('fotoProduto'), async (req, res) => {
    try {
        const imageUrl = await uploadImageToAzure(req.file);
        await cadastrarProduto({
            marca: req.body.marca,
            modelo: req.body.modelo,
            valor: parseFloat(req.body.valor),
            quantidade: parseInt(req.body.quantidade),
            fotoUrl: imageUrl 
        });
        res.redirect('/');
    } catch (error) {
        res.status(500).send('Erro ao cadastrar produto.');
    }
});

app.post('/cadastro-cliente', async (req, res) => {
    try {
        await cadastrarCliente(req.body);
        res.redirect('/clientes');
    } catch (error) {
        res.status(500).send("Erro ao cadastrar cliente.");
    }
});

app.post('/excluir-cliente', async (req, res) => {
    try {
        await excluirCliente(req.body.email);
        res.redirect('/clientes');
    } catch (error) {
        res.status(500).send("Erro ao excluir cliente.");
    }
});

app.post('/editar-cliente', async (req, res) => {
    try {
        await atualizarCliente(req.body);
        res.redirect('/clientes');
    } catch (error) {
        res.status(500).send("Erro ao salvar edições de cliente.");
    }
});

// NOVA ROTA: Processar o Checkout
app.post('/checkout', async (req, res) => {
    try {
        await realizarCheckout(req.body);
        res.send(`
            <body style="background:#0a0a0a; color:#00ff00; font-family:sans-serif; text-align:center; padding:50px;">
                <h1>✅ Pedido Realizado com Sucesso!</h1>
                <p>O estoque foi atualizado automaticamente.</p>
                <a href="/" style="color:#fff;">Voltar para a vitrine</a>
            </body>
        `);
    } catch (error) {
        res.send(`
            <body style="background:#0a0a0a; color:#ff3333; font-family:sans-serif; text-align:center; padding:50px;">
                <h1>❌ Erro no Pedido</h1>
                <p>${error.message}</p>
                <a href="/" style="color:#fff;">Voltar</a>
            </body>
        `);
    }
});

app.listen(port, () => {
    console.log(`Servidor rodando na porta ${port}`);
});