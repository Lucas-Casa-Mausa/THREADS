from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.models.quiz_question import QuizQuestion

# Quiz content. The order here is the order in the quiz, and `section` is the
# lesson of the site that answers the question.
INITIAL_QUESTIONS = [
    {
        "id": "q1",
        "section": "hero",
        "question": "O que melhor descreve concorrência?",
        "options": [
            {"id": "a", "text": "Duas tarefas executam exatamente no mesmo instante"},
            {"id": "b", "text": "Várias tarefas avançam em períodos que se sobrepõem"},
            {"id": "c", "text": "Uma tarefa só começa quando a outra termina"},
            {"id": "d", "text": "Cada tarefa roda em uma thread própria do sistema operacional"},
        ],
        "correct": "b",
        "feedback": {
            "correct": "Exato! Concorrência é lidar com várias tarefas no mesmo período, mesmo que só uma execute a cada instante.",
            "incorrect": "Quase! Concorrência é lidar com várias tarefas no mesmo período. Elas não precisam executar no mesmo instante, nem usar threads.",
        },
    },
    {
        "id": "q2",
        "section": "hero",
        "question": "Qual afirmação é verdadeira sobre paralelismo?",
        "options": [
            {"id": "a", "text": "Acontece mesmo com um único núcleo de CPU"},
            {"id": "b", "text": "É o mesmo que concorrência"},
            {"id": "c", "text": "Exige mais de um núcleo de CPU"},
            {"id": "d", "text": "É sempre mais rápido que código sequencial"},
        ],
        "correct": "c",
        "feedback": {
            "correct": "Correto! Para duas tarefas executarem no mesmo instante, cada uma precisa do seu núcleo.",
            "incorrect": "Não exatamente. Paralelismo é executar no mesmo instante, e isso exige mais de um núcleo. Dividir o trabalho também tem custo, então nem sempre compensa.",
        },
    },
    {
        "id": "q3",
        "section": "code",
        "question": "No Python padrão, quando usar threads costuma acelerar um programa?",
        "options": [
            {"id": "a", "text": "Quando ele faz cálculos pesados"},
            {"id": "b", "text": "Quando ele passa a maior parte do tempo esperando rede ou disco"},
            {"id": "c", "text": "Sempre que o computador tem vários núcleos"},
            {"id": "d", "text": "Nunca, por causa do GIL"},
        ],
        "correct": "b",
        "feedback": {
            "correct": "Perfeito! Enquanto uma thread espera, ela libera o GIL e outra pode executar.",
            "incorrect": "Pense em quando o programa está esperando, não calculando. O GIL impede que duas threads executem código Python ao mesmo tempo, mas é liberado durante a espera.",
        },
    },
    {
        "id": "q4",
        "section": "timeline",
        "question": "Três tarefas só de cálculo levam 100, 150 e 80 ms. Revezando em um único núcleo, quanto tempo levam no total?",
        "options": [
            {"id": "a", "text": "Cerca de 330 ms"},
            {"id": "b", "text": "Cerca de 150 ms"},
            {"id": "c", "text": "Cerca de 110 ms"},
            {"id": "d", "text": "Depende de qual começa primeiro"},
        ],
        "correct": "a",
        "feedback": {
            "correct": "Isso! Sem espera para aproveitar, um núcleo precisa fazer os 330 ms de trabalho.",
            "incorrect": "O revezamento só ganha tempo quando há espera. Aqui o núcleo precisa fazer todo o trabalho: 100 + 150 + 80 = 330 ms.",
        },
    },
    {
        "id": "q5",
        "section": "timeline",
        "question": "Três tarefas só de cálculo levam 100, 150 e 80 ms. Em paralelo, cada uma no seu núcleo, quanto tempo levam no total?",
        "options": [
            {"id": "a", "text": "330 ms, porque o trabalho é o mesmo"},
            {"id": "b", "text": "110 ms, um terço do tempo"},
            {"id": "c", "text": "80 ms, o tempo da mais curta"},
            {"id": "d", "text": "150 ms, o tempo da mais longa"},
        ],
        "correct": "d",
        "feedback": {
            "correct": "Isso! Todas começam juntas, e o conjunto só termina quando a mais longa termina.",
            "incorrect": "As três começam juntas, então o total é o da mais longa: 150 ms. Os outros núcleos ficam ociosos no fim, por isso não chega a um terço.",
        },
    },
    {
        "id": "q6",
        "section": "race",
        "question": "O contador vale 0. As threads A e B leem o valor, e só depois cada uma soma 1 e grava o resultado. Quanto vale o contador no fim?",
        "options": [
            {"id": "a", "text": "0"},
            {"id": "b", "text": "2"},
            {"id": "c", "text": "1"},
            {"id": "d", "text": "Nada, o programa termina com erro"},
        ],
        "correct": "c",
        "feedback": {
            "correct": "Exato! As duas leram 0 e gravaram 1. Um incremento se perdeu, sem nenhum erro.",
            "incorrect": "As duas leram 0, então as duas gravaram 1: a segunda gravação apagou a primeira. É uma condição de corrida, e ela não gera erro nenhum.",
        },
    },
    {
        "id": "q7",
        "section": "race",
        "question": "O que um lock garante quando todas as threads o usam para mexer no contador?",
        "options": [
            {"id": "a", "text": "Só uma thread por vez fica entre a leitura e a gravação"},
            {"id": "b", "text": "A thread A sempre executa antes da B"},
            {"id": "c", "text": "O programa fica mais rápido"},
            {"id": "d", "text": "Nenhuma thread precisa esperar"},
        ],
        "correct": "a",
        "feedback": {
            "correct": "Isso! A ordem das threads continua livre, mas nenhuma lê um valor que a outra está prestes a mudar.",
            "incorrect": "O lock não define quem vai primeiro nem acelera nada: ele faz as outras threads esperarem, para que só uma por vez leia e grave.",
        },
    },
    {
        "id": "q10",
        "section": "deadlock",
        "question": "A thread A segura o lock 1 e espera o lock 2. A thread B segura o lock 2 e espera o lock 1. O que acontece?",
        "options": [
            {"id": "a", "text": "O Python percebe e gera um erro"},
            {"id": "b", "text": "A que chegou primeiro recebe os dois locks"},
            {"id": "c", "text": "As duas esperam para sempre"},
            {"id": "d", "text": "Os locks são liberados depois de um tempo"},
        ],
        "correct": "c",
        "feedback": {
            "correct": "Isso! Cada uma segura o que a outra precisa, e nenhuma solta o que tem. É um deadlock, e não aparece erro nenhum.",
            "incorrect": "Cada uma segura o que a outra precisa, e nenhuma solta o que tem, então as duas esperam para sempre. O Python não detecta isso nem gera erro.",
        },
    },
    {
        "id": "q11",
        "section": "deadlock",
        "question": "Duas threads precisam dos mesmos dois locks. Qual mudança garante que elas não travem?",
        "options": [
            {"id": "a", "text": "As duas pegarem os locks na mesma ordem"},
            {"id": "b", "text": "Esperar um pouco entre um lock e o outro"},
            {"id": "c", "text": "Uma thread começar antes da outra"},
            {"id": "d", "text": "Dividir o trabalho entre mais threads"},
        ],
        "correct": "a",
        "feedback": {
            "correct": "Isso! Quem chega depois espera sem segurar nada, então a outra sempre consegue pegar os dois e terminar.",
            "incorrect": "Mudar o ritmo só deixa o problema mais raro ou mais frequente. Com a mesma ordem, quem chega depois espera sem segurar nada, e a outra sempre termina.",
        },
    },
    {
        "id": "q8",
        "section": "code",
        "question": "Um programa no Python padrão só faz cálculos e leva 2,8 s. Em um computador com vários núcleos, qual mudança deve reduzir bastante esse tempo?",
        "options": [
            {"id": "a", "text": "Dividir o trabalho entre threads"},
            {"id": "b", "text": "Reescrever com asyncio"},
            {"id": "c", "text": "Proteger os cálculos com um lock"},
            {"id": "d", "text": "Dividir o trabalho entre processos"},
        ],
        "correct": "d",
        "feedback": {
            "correct": "Isso! Cada processo tem seu próprio GIL, então os cálculos executam em paralelo de verdade.",
            "incorrect": "Com o GIL, só uma thread por vez executa código Python, e o asyncio usa uma thread só. Processos separados conseguem usar vários núcleos.",
        },
    },
    {
        "id": "q9",
        "section": "code",
        "question": "Uma função async faz um cálculo longo, sem nenhum await. O que acontece com as outras tarefas do asyncio enquanto isso?",
        "options": [
            {"id": "a", "text": "Continuam em outro núcleo"},
            {"id": "b", "text": "Ficam paradas até o cálculo terminar"},
            {"id": "c", "text": "Continuam em outra thread"},
            {"id": "d", "text": "São canceladas"},
        ],
        "correct": "b",
        "feedback": {
            "correct": "Exato! O asyncio só troca de tarefa em um await. Sem ele, o cálculo segura todo mundo.",
            "incorrect": "O asyncio usa uma thread só e troca de tarefa apenas em um await. Sem nenhum await no cálculo, todas as outras ficam paradas.",
        },
    },
]

async def seed_quiz_questions(db: AsyncSession) -> None:
    """Make the quiz questions in the database match this file, removing any others."""
    for position, question in enumerate(INITIAL_QUESTIONS):
        await db.merge(QuizQuestion(**question, position=position))
    current_ids = [question["id"] for question in INITIAL_QUESTIONS]
    await db.execute(delete(QuizQuestion).where(QuizQuestion.id.not_in(current_ids)))
    await db.commit()
