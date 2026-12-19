// Shared by the chat selector and the Worker. No credentials or account state.
export const ASTRA_MODEL='gpt-6.3-astra';
export const effortLevels=Object.freeze({
 auto:['Automático','A LIA escolhe conforme a pergunta.'],
 low:['Baixo','Respostas rápidas para tarefas simples.'],
 medium:['Médio','Explicações e exemplos do dia a dia.'],
 high:['Alto','Problemas com várias etapas e revisão de código.'],
 xhigh:['Extra alto','Análise de alternativas e verificação dos resultados.'],
 max:['Máximo','Problemas complexos. Pode levar mais tempo.']
});
export const validEffort=value=>typeof value==='string'&&Object.hasOwn(effortLevels,value);
