const API_URL = "http://localhost:5188/api";
let alunoLogadoId = null;
let dadosAlunoAtual = null; // Armazena o objeto completo do aluno para edição

// --- Lógica de Autenticação ---

function toggleAuth(mode) {
    document.querySelectorAll('.auth-tabs button').forEach(b => b.classList.remove('active'));
    document.getElementById('auth-msg').innerText = '';

    if (mode === 'login') {
        document.getElementById('login-form').classList.remove('hidden');
        document.getElementById('cadastro-form').classList.add('hidden');
        document.querySelectorAll('.auth-tabs button')[0].classList.add('active');
    } else {
        document.getElementById('login-form').classList.add('hidden');
        document.getElementById('cadastro-form').classList.remove('hidden');
        document.querySelectorAll('.auth-tabs button')[1].classList.add('active');
        garantirPlanosExistem();
    }
}

function selecionarPlanoOption(element, nome, valor) {
    document.querySelectorAll('.plan-option').forEach(el => el.classList.remove('selected'));
    element.classList.add('selected');
    document.getElementById('selectedPlanData').value = JSON.stringify({ nome, valor });
}

async function realizarLogin() {
    const idInput = document.getElementById('loginId').value;
    if (!idInput || isNaN(idInput)) {
        mostrarMsg("Por favor, digite um ID numérico válido.", "error");
        return;
    }

    try {
        const res = await fetch(`${API_URL}/Aluno/id/${idInput}`);
        if (res.ok) {
            const aluno = await res.json();
            loginComSucesso(aluno);
        } else {
            mostrarMsg("ID não encontrado. Verifique ou cadastre-se.", "error");
        }
    } catch (e) {
        mostrarMsg("Erro de conexão com o servidor.", "error");
    }
}

async function loginComSucesso(aluno) {
    alunoLogadoId = aluno.id;
    // BUSCAR LISTA DE PLANOS E ACHAR O PLANO DO ALUNO
    if (aluno.planoId) {
        try {
            const resPlano = await fetch(`${API_URL}/Plano`);
            if (resPlano.ok) {
                const planos = await resPlano.json();
                aluno.plano = planos.find(p => p.id === aluno.planoId);
            }
        } catch (e) {
            console.error("Erro ao carregar plano:", e);
        }
    }
    document.getElementById('user-name').innerText = aluno.nome;

    document.getElementById('auth-screen').classList.add('hidden');

    document.getElementById('app-screen').classList.remove('hidden');

    carregarHistoricoCheckin();

    exibirDadosAluno(aluno);

}



function logout() {
    alunoLogadoId = null;
    dadosAlunoAtual = null;
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('app-screen').classList.add('hidden');
    document.getElementById('loginId').value = '';
    mostrarMsg("", "");

    // Reseta visual da edição se estiver aberto
    cancelarEdicao();
}

// --- Lógica de Cadastro Inteligente ---

async function garantirPlanosExistem() {
    const planosPadrao = [
        { nome: "Econômico", valorMensal: 70, duracaoMeses: 12 },
        { nome: "Mediano", valorMensal: 120, duracaoMeses: 12 },
        { nome: "Completo", valorMensal: 200, duracaoMeses: 12 }
    ];

    try {
        const res = await fetch(`${API_URL}/Plano`);
        const planosAtuais = await res.json();

        for (const padrao of planosPadrao) {
            const existe = planosAtuais.find(p => p.nome === padrao.nome);
            if (!existe) {
                await fetch(`${API_URL}/Plano`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(padrao)
                });
            }
        }
    } catch (error) {
        console.error("Erro ao sincronizar planos:", error);
    }
}

async function realizarCadastro() {
    const nome = document.getElementById('novoNome').value;
    const email = document.getElementById('novoEmail').value;
    const telefone = document.getElementById('novoTelefone').value;
    const planDataJson = document.getElementById('selectedPlanData').value;

    if (!nome || !email || !telefone || !planDataJson) {
        mostrarMsg("Preencha todos os campos e escolha um plano.", "error");
        return;
    }

    const planData = JSON.parse(planDataJson);

    try {
        const resPlanos = await fetch(`${API_URL}/Plano`);
        const todosPlanos = await resPlanos.json();
        const planoBanco = todosPlanos.find(p => p.nome === planData.nome);

        if (!planoBanco) {
            mostrarMsg("Erro: Plano selecionado indisponível no sistema.", "error");
            return;
        }

        const novoAluno = {
            nome: nome,
            email: email,
            telefone: telefone,
            planoId: planoBanco.id
        };

        const resAluno = await fetch(`${API_URL}/Aluno`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(novoAluno)
        });

        if (resAluno.status === 201) {
            const alunoCriado = await resAluno.json();
            alert(`CADASTRO SUCESSO!\n\nSeu ID de acesso é: ${alunoCriado.id}\nGuarde este número para fazer login.`);

            toggleAuth('login');
            document.getElementById('loginId').value = alunoCriado.id;
            mostrarMsg("Use o ID acima para entrar.", "success");
        } else {
            mostrarMsg("Erro ao cadastrar. Verifique os dados.", "error");
        }

    } catch (e) {
        console.error(e);
        mostrarMsg("Erro de comunicação.", "error");
    }
}

function mostrarMsg(texto, tipo) {
    const div = document.getElementById('auth-msg');
    div.innerText = texto;
    div.className = tipo;
}

// --- Funções Internas do Usuário Logado ---

function showSection(id) {
    document.querySelectorAll('main section').forEach(s => s.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
}

async function fazerCheckinAutomatico() {
    if (!alunoLogadoId) return;

    const res = await fetch(`${API_URL}/Checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alunoId: alunoLogadoId })
    });

    const msgDiv = document.getElementById('checkinMensagem');
    const data = await res.json();

    if (res.ok) {
        msgDiv.innerHTML = `<span class='success'>Check-in confirmado! (ID: ${data.checkin.id})</span>`;
        carregarHistoricoCheckin();
    } else {
        msgDiv.innerHTML = `<span class='error'>${typeof data === 'string' ? data : "Erro ou check-in duplicado."}</span>`;
    }
}

async function carregarHistoricoCheckin() {
    if (!alunoLogadoId) return;
    const res = await fetch(`${API_URL}/Checkin/historico/${alunoLogadoId}`);
    const lista = document.getElementById('listaCheckins');
    lista.innerHTML = '';

    if (res.ok) {
        const checkins = await res.json();
        checkins.forEach(c => {
            lista.innerHTML += `<li>${new Date(c.dataHora).toLocaleString('pt-BR')}</li>`;
        });
    } else {
        lista.innerHTML = '<li>Nenhum check-in recente.</li>';
    }
}

function exibirDadosAluno(aluno) {
    dadosAlunoAtual = aluno; // Salva para edição

    const div = document.getElementById('dadosAlunoDisplay');
    const planoNome = aluno.plano ? aluno.plano.nome : "Sem plano";
    const planoFim = aluno.plano ? new Date(aluno.plano.dataFim).toLocaleDateString() : "-";

    div.innerHTML = `
        <div class="card-dados">
            <p><strong>ID de Acesso:</strong> ${aluno.id}</p>
            <p><strong>Nome:</strong> ${aluno.nome}</p>
            <p><strong>Email:</strong> ${aluno.email}</p>
            <p><strong>Telefone:</strong> ${aluno.telefone}</p>
            <hr>
            <p><strong>Plano Atual:</strong> ${planoNome}</p>
            <p><strong>Vencimento:</strong> ${planoFim}</p>
        </div>
    `;
}

// --- NOVAS FUNÇÕES: EDITAR E DELETAR ---

async function deletarConta() {
    if (!alunoLogadoId) return;

    const confirmacao = confirm("Tem certeza que deseja excluir sua conta? Essa ação não pode ser desfeita.");

    if (confirmacao) {
        try {
            const res = await fetch(`${API_URL}/Aluno/${alunoLogadoId}`, {
                method: 'DELETE'
            });

            if (res.status === 204 || res.ok) {
                alert("Conta excluída com sucesso.");
                logout();
            } else {
                alert("Erro ao excluir conta. Tente novamente.");
            }
        } catch (e) {
            console.error(e);
            alert("Erro de conexão ao tentar excluir.");
        }
    }
}


function abrirFormEdicao() {
    if (!dadosAlunoAtual) return;

    // Preenche inputs
    document.getElementById('editNome').value = dadosAlunoAtual.nome;
    document.getElementById('editEmail').value = dadosAlunoAtual.email;
    document.getElementById('editTelefone').value = dadosAlunoAtual.telefone;

    // Alterna visualização
    document.getElementById('dadosAlunoDisplay').classList.add('hidden');
    document.getElementById('acoesAluno').classList.add('hidden');
    document.getElementById('form-edicao').classList.remove('hidden');
}

function cancelarEdicao() {
    document.getElementById('form-edicao').classList.add('hidden');
    document.getElementById('dadosAlunoDisplay').classList.remove('hidden');
    document.getElementById('acoesAluno').classList.remove('hidden');
}

async function salvarEdicao() {
    const nome = document.getElementById('editNome').value;
    const email = document.getElementById('editEmail').value;
    const telefone = document.getElementById('editTelefone').value;

    if (!nome || !email || !telefone) {
        alert("Preencha todos os campos.");
        return;
    }

    // Mantém o ID e o PlanoId originais
    const alunoAtualizado = {
        id: alunoLogadoId,
        nome: nome,
        email: email,
        telefone: telefone,
        planoId: dadosAlunoAtual.planoId
    };

    try {
        const res = await fetch(`${API_URL}/Aluno`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(alunoAtualizado)
        });

        if (res.ok) {
            alert("Dados atualizados com sucesso!");

            // Recarrega os dados do servidor para atualizar a tela
            const resGet = await fetch(`${API_URL}/Aluno/id/${alunoLogadoId}`);
            const alunoNovo = await resGet.json();

            exibirDadosAluno(alunoNovo);
            cancelarEdicao();
        } else {
            alert("Erro ao atualizar dados.");
        }
    } catch (e) {
        console.error(e);
        alert("Erro de conexão.");
    }
}