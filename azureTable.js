const { TableServiceClient, TableClient } = require('@azure/data-tables');
require('dotenv').config();

const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;

if (!connectionString) {
    throw new Error("A string de conexão do Azure não foi encontrada no .env");
}

const tableServiceClient = TableServiceClient.fromConnectionString(connectionString);

const NOME_TABELA_PRODUTOS = 'KelvynProdutos';
const NOME_TABELA_CLIENTES = 'KelvynClientes';
const NOME_TABELA_PEDIDOS = 'KelvynPedidos';

async function inicializarTabelas() {
    const tabelas = [NOME_TABELA_PRODUTOS, NOME_TABELA_CLIENTES, NOME_TABELA_PEDIDOS];
    for (const tabela of tabelas) {
        await tableServiceClient.createTable(tabela);
        console.log(`Tabela '${tabela}' verificada/criada com sucesso!`);
    }
}

// =================== PRODUTOS ===================
async function cadastrarProduto(produto) {
    const tableClient = TableClient.fromConnectionString(connectionString, NOME_TABELA_PRODUTOS);
    const entity = {
        partitionKey: produto.marca,  
        rowKey: produto.modelo,       
        valor: produto.valor,
        quantidade: produto.quantidade,
        fotoUrl: produto.fotoUrl      
    };
    await tableClient.createEntity(entity);
    return entity;
}

async function listarProdutos(filtros = {}) {
    const tableClient = TableClient.fromConnectionString(connectionString, NOME_TABELA_PRODUTOS);
    const produtos = [];
    const iterador = tableClient.listEntities();
    
    for await (const entity of iterador) {
        let atendeFiltros = true;
        if (filtros.marca && !entity.partitionKey.toLowerCase().includes(filtros.marca.toLowerCase())) atendeFiltros = false;
        if (filtros.modelo && !entity.rowKey.toLowerCase().includes(filtros.modelo.toLowerCase())) atendeFiltros = false;
        if (filtros.preco && entity.valor > parseFloat(filtros.preco)) atendeFiltros = false;

        if (atendeFiltros) produtos.push(entity);
    }
    return produtos;
}

async function excluirProduto(marca, modelo) {
    const tableClient = TableClient.fromConnectionString(connectionString, NOME_TABELA_PRODUTOS);
    await tableClient.deleteEntity(marca, modelo);
}

async function buscarProduto(marca, modelo) {
    const tableClient = TableClient.fromConnectionString(connectionString, NOME_TABELA_PRODUTOS);
    return await tableClient.getEntity(marca, modelo);
}

async function atualizarProduto(produto) {
    const tableClient = TableClient.fromConnectionString(connectionString, NOME_TABELA_PRODUTOS);
    
    const entity = {
        partitionKey: produto.marca || produto.partitionKey,
        rowKey: produto.modelo || produto.rowKey,
        valor: produto.valor,
        quantidade: produto.quantidade
    };

    await tableClient.updateEntity(entity, "Merge");
}

// =================== CLIENTES ===================
async function cadastrarCliente(cliente) {
    const tableClient = TableClient.fromConnectionString(connectionString, NOME_TABELA_CLIENTES);
    const entity = {
        partitionKey: "Cliente",
        rowKey: cliente.email,
        nome: cliente.nome,
        telefone: cliente.telefone,
        endereco: cliente.endereco,
        discord: cliente.discord
    };
    await tableClient.createEntity(entity);
    return entity;
}

async function listarClientes() {
    const tableClient = TableClient.fromConnectionString(connectionString, NOME_TABELA_CLIENTES);
    const clientes = [];
    const iterador = tableClient.listEntities();
    for await (const entity of iterador) clientes.push(entity);
    return clientes;
}

async function excluirCliente(email) {
    const tableClient = TableClient.fromConnectionString(connectionString, NOME_TABELA_CLIENTES);
    await tableClient.deleteEntity("Cliente", email);
}

async function buscarCliente(email) {
    const tableClient = TableClient.fromConnectionString(connectionString, NOME_TABELA_CLIENTES);
    return await tableClient.getEntity("Cliente", email);
}

async function atualizarCliente(cliente) {
    const tableClient = TableClient.fromConnectionString(connectionString, NOME_TABELA_CLIENTES);
    const entity = {
        partitionKey: "Cliente",
        rowKey: cliente.email,
        nome: cliente.nome,
        telefone: cliente.telefone,
        endereco: cliente.endereco,
        discord: cliente.discord
    };
    await tableClient.updateEntity(entity, "Merge");
}

// =================== PEDIDOS E CHECKOUT ===================
async function listarHistoricoCliente(emailCliente) {
    const tableClient = TableClient.fromConnectionString(connectionString, NOME_TABELA_PEDIDOS);
    const historico = [];
    try {
        const iterador = tableClient.listEntities({
            queryOptions: { filter: `PartitionKey eq '${emailCliente}'` }
        });
        for await (const pedido of iterador) {
            historico.push(pedido);
        }
    } catch (error) {
        console.error("Cliente ainda não tem histórico.");
    }
    return historico;
}

async function realizarCheckout(dadosPedido) {
    const tableClientPedidos = TableClient.fromConnectionString(connectionString, NOME_TABELA_PEDIDOS);
    
    // 1. Busca o produto para validar estoque
    const produto = await buscarProduto(dadosPedido.marca, dadosPedido.modelo);
    const qtdDesejada = parseInt(dadosPedido.quantidadeComprada);

    if (produto.quantidade < qtdDesejada) {
        throw new Error("Estoque insuficiente para esta quantidade!");
    }

    // 2. Abate do estoque
    produto.quantidade -= qtdDesejada;
    await atualizarProduto(produto);

    // 3. Registra o pedido na tabela KelvynPedidos
    const idPedido = Date.now().toString(); // Gera um ID único baseado na data
    const pedidoEntity = {
        partitionKey: dadosPedido.emailCliente, // E-mail do cliente é a chave de busca
        rowKey: idPedido,
        marca: dadosPedido.marca,
        modelo: dadosPedido.modelo,
        quantidade: qtdDesejada,
        valorTotal: parseFloat(produto.valor) * qtdDesejada,
        metodoPagamento: dadosPedido.pagamento,
        metodoEntrega: dadosPedido.entrega,
        dataHora: new Date().toLocaleDateString('pt-BR')
    };

    await tableClientPedidos.createEntity(pedidoEntity);
}

module.exports = { 
    inicializarTabelas, cadastrarProduto, listarProdutos, excluirProduto, buscarProduto, atualizarProduto, 
    cadastrarCliente, listarClientes, excluirCliente, buscarCliente, atualizarCliente, 
    listarHistoricoCliente, realizarCheckout 
};