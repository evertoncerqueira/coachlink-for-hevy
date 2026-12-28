// @ts-nocheck — plain-JS Worker (zero deps); types added incrementally.
import { spreadsheetToCoachText } from "./spreadsheet.ts";
import { buildWorkoutReport } from "./report.ts";
import { renderWorkoutReportPage } from "./report-view.ts";
import { renderWorkoutStickerPage } from "./workout-sticker.ts";
import { renderPrivacyPage } from "./privacy.ts";
import { parseCycleInput, expandCycle, applyAbdominalEveryOtherDay, applyLooseNotes, importCycleBatch } from "./cycle-import.ts";
import { cycleDraftNotice, cycleDraftScript } from "./cycle-draft.ts";
// CoachLink for Hevy — Cloudflare Worker port of the Python app in ../../app.
// Zero dependencies. Secrets come from Worker env/secrets only:
//   HEVY_CLIENT_SECRET (required for OAuth), COACHLINK_SESSION_SECRET (recommended),
// Sessions: AES-GCM-encrypted HttpOnly cookie (Workers are stateless).

const MOCK_TITLES = ["Abdominal (Máquina)","Afundo No Smith","Agachamento Hack (Máquina)","Cadeira Abdutora (Máquina)","Cadeira Extensora (Máquina)","Cadeira Flexora (Máquina)","Crossover na Polia","Crucifixo (Máquina)","Crucifixo Inclinado Máquina","Crucifixo Invertido (Cabo)","Crucifixo Invertido (Halter)","Desenvolvimento Arnold (Halter)","Desenvolvimento Militar (Halter)","Elevação Frontal C/ Arco","Elevação Lateral Sentado (Halter)","Elevação Lateral Unilateral (Cabo)","Elevação Pélvica (Barra)","Encolhimento (Halter)","Hex Press Inclinado (H)","Leg Press 45º (Máquina)","Mesa Flexora (Máquina)","Panturrilha em Pé (Máquina)","Panturrilha no Leg Press","Puxada Alta (Cabo)","Puxada Unilateral diagonal","Remada Curvada (Barra)","Remada Meadows (Barra)","Remada Sentada com Pegada Aberta (Cabo)","Remada Serrote (Halter)","Rosca Direta (Cabo)","Rosca Martelo (Halter)","Rosca Scott (Máquina)","Stiff Halteres","Supino Inclinado (Halter)","Supino Reto (Halter)","Tríceps Coice (Cabo)","Tríceps na Polia com Corda","Incline Bench Press (Smith Machine)","Bench Press (Cable)","Cable Fly Crossovers","Lateral Raise (Dumbbell)","Shoulder Press (Dumbbell)","Triceps Pushdown","Crunch (Machine)","Stair Machine (Steps)","Stair Machine (Floors)","Cycling","Elliptical Trainer","Incline Bench Press (Dumbbell)","Bench Press (Barbell)","Bench Press (Dumbbell)","Seated Cable Row - Bar Wide Grip","Lat Pulldown - Close Grip (Cable)","Single Arm Cable Row","Rear Delt Reverse Fly (Cable)","Rear Delt Reverse Fly (Dumbbell)","Face Pull","Chest Press (Machine)","Lateral Raise (Cable)","Front Raise (Barbell)","Triceps Extension (Cable)","Reverse Grip Lat Pulldown (Cable)","Straight Arm Lat Pulldown (Cable)","EZ Bar Biceps Curl","Reverse Grip Cable Curl","Squat (Smith Machine)","Leg Press (Machine)","Leg Extension (Machine)","Lying Leg Curl (Machine)","Seated Calf Raise","Calf Extension (Machine)","Hip Abduction (Machine)","Seated Leg Curl (Machine)","Romanian Deadlift (Barbell)","Bulgarian Split Squat","Bent Over Row (Barbell)","Concentration Curl"];

// PT coach names -> Hevy catalog titles. The official Hevy catalog is in
// English (is_custom:false); a user's own custom exercises (is_custom:true)
// often carry PT names. Targets are tried in order, so official EN titles
// come first and PT titles are only a fallback — otherwise routines end up
// built from custom exercises even when an official equivalent exists.
const ALIASES = {
  // peito
  "supino reto halteres":["Bench Press (Dumbbell)","Supino Reto (Halter)"],
  "supino reto halter":["Bench Press (Dumbbell)","Supino Reto (Halter)"],
  "supino reto barra":["Bench Press (Barbell)","Supino Reto (Barra)"],
  "supino reto maquina":["Chest Press (Machine)","Supino Reto (Máquina)"],
  "supino reto":["Bench Press (Barbell)","Bench Press (Dumbbell)","Supino Reto (Halter)","Supino Reto (Barra)"],
  "supino inclinado halteres":["Incline Bench Press (Dumbbell)","Supino Inclinado (Halter)"],
  "supino inclinado halter":["Incline Bench Press (Dumbbell)","Supino Inclinado (Halter)"],
  "supino inclinado barra":["Incline Bench Press (Barbell)","Supino Inclinado (Barra)"],
  "supino inclinado maquina":["Incline Chest Press (Machine)","Supino Inclinado (Máquina)"],
  "supino inclinado":["Incline Bench Press (Dumbbell)","Incline Bench Press (Barbell)","Supino Inclinado (Halter)"],
  "supino declinado":["Decline Bench Press (Barbell)","Decline Bench Press (Dumbbell)","Supino Declinado (Barra)"],
  "supino maquina":["Chest Press (Machine)","Supino (Máquina)"],
  "supino":["Bench Press (Barbell)","Bench Press (Dumbbell)","Supino Reto (Halter)"],
  "crucifixo inclinado":["Incline Chest Fly (Dumbbell)","Crucifixo Inclinado Máquina","Crucifixo Inclinado (Halter)"],
  "crucifixo invertido cabo":["Rear Delt Reverse Fly (Cable)","Crucifixo Invertido (Cabo)"],
  "crucifixo invertido halter":["Rear Delt Reverse Fly (Dumbbell)","Crucifixo Invertido (Halter)"],
  "crucifixo invertido maquina":["Rear Delt Reverse Fly (Machine)","Crucifixo Invertido (Máquina)"],
  "crucifixo invertido":["Rear Delt Reverse Fly (Dumbbell)","Rear Delt Reverse Fly (Cable)","Rear Delt Reverse Fly (Machine)","Crucifixo Invertido (Cabo)","Crucifixo Invertido (Halter)"],
  "crucifixo maquina":["Chest Fly (Machine)","Butterfly (Pec Deck)","Crucifixo (Máquina)"],
  "crucifixo halter":["Chest Fly (Dumbbell)","Crucifixo (Halter)"],
  "crucifixo":["Chest Fly (Dumbbell)","Chest Fly (Machine)","Butterfly (Pec Deck)","Crucifixo (Máquina)"],
  "voador":["Butterfly (Pec Deck)","Chest Fly (Machine)","Crucifixo (Máquina)"],
  "peck deck":["Butterfly (Pec Deck)","Chest Fly (Machine)"],
  "crossover":["Cable Fly Crossovers","Crossover na Polia"],
  "cross over":["Cable Fly Crossovers","Crossover na Polia"],
  "flexao de braco":["Push Up","Flexão de Braço"],
  "flexao":["Push Up","Flexão de Braço"],
  // costas
  "puxada alta":["Lat Pulldown (Cable)","Lat Pulldown (Machine)","Puxada Alta (Cabo)"],
  "puxada frente":["Lat Pulldown (Cable)","Puxada Alta (Cabo)"],
  "puxada neutra":["Lat Pulldown - Close Grip (Cable)","Lat Pulldown (Cable)","Puxada Neutra"],
  "puxada supinada":["Reverse Grip Lat Pulldown (Cable)","Puxada Supinada"],
  "puxada unilateral":["Single Arm Lat Pulldown","Puxada Unilateral diagonal"],
  "puxada":["Lat Pulldown (Cable)","Lat Pulldown (Machine)","Puxada Alta (Cabo)"],
  "barra fixa":["Pull Up","Barra Fixa"],
  "remada curvada barra":["Bent Over Row (Barbell)","Remada Curvada (Barra)"],
  "remada curvada halter":["Bent Over Row (Dumbbell)","Remada Curvada (Halter)"],
  "remada curvada":["Bent Over Row (Barbell)","Bent Over Row (Dumbbell)","Remada Curvada (Barra)"],
  "remada serrote":["Dumbbell Row","Remada Serrote (Halter)"],
  "remada unilateral":["Dumbbell Row","Remada Serrote (Halter)"],
  "remada sentada":["Seated Cable Row - V Grip (Cable)","Seated Cable Row - Bar Grip","Seated Row (Machine)","Remada Sentada com Pegada Aberta (Cabo)"],
  "remada baixa":["Seated Cable Row - V Grip (Cable)","Seated Cable Row - Bar Grip","Seated Row (Machine)","Remada Baixa"],
  "remada cavalinho":["T Bar Row","Remada Cavalinho"],
  "remada t":["T Bar Row","Remada T"],
  "remada meadows":["Meadows Row","Remada Meadows (Barra)"],
  "remada maquina":["Seated Row (Machine)","Iso-Lateral Row (Machine)","Remada (Máquina)"],
  "remada":["Bent Over Row (Barbell)","Seated Cable Row - V Grip (Cable)","Remada Curvada (Barra)"],
  "pullover":["Pullover (Dumbbell)","Pullover"],
  "pulldown":["Rope Straight Arm Pulldown","Lat Pulldown (Cable)"],
  "encolhimento":["Shrug (Dumbbell)","Shrug (Barbell)","Encolhimento (Halter)"],
  // ombros
  "desenvolvimento arnold":["Arnold Press (Dumbbell)","Desenvolvimento Arnold (Halter)"],
  "desenvolvimento com halteres":["Shoulder Press (Dumbbell)","Desenvolvimento Militar (Halter)","Desenvolvimento com Halteres"],
  "desenvolvimento halteres":["Shoulder Press (Dumbbell)","Desenvolvimento Militar (Halter)"],
  "desenvolvimento halter":["Shoulder Press (Dumbbell)","Desenvolvimento Militar (Halter)"],
  "desenvolvimento barra":["Overhead Press (Barbell)","Standing Military Press (Barbell)","Desenvolvimento Militar (Barra)"],
  "desenvolvimento militar":["Standing Military Press (Barbell)","Overhead Press (Barbell)","Shoulder Press (Dumbbell)","Desenvolvimento Militar (Halter)","Desenvolvimento Militar (Barra)"],
  "desenvolvimento maquina":["Seated Shoulder Press (Machine)","Desenvolvimento (Máquina)"],
  "desenvolvimento":["Shoulder Press (Dumbbell)","Overhead Press (Barbell)","Seated Shoulder Press (Machine)","Desenvolvimento Militar (Halter)"],
  "elevacao lateral cabo":["Lateral Raise (Cable)","Elevação Lateral Unilateral (Cabo)"],
  "elevacao lateral maquina":["Lateral Raise (Machine)","Elevação Lateral (Máquina)"],
  "elevacao lateral":["Lateral Raise (Dumbbell)","Lateral Raise (Cable)","Elevação Lateral Sentado (Halter)"],
  "elevacao frontal":["Front Raise (Dumbbell)","Front Raise (Barbell)","Front Raise (Cable)","Elevação Frontal C/ Arco"],
  "face pull":["Face Pull"],
  // biceps
  "rosca direta barra":["Bicep Curl (Barbell)","Rosca Direta (Barra)"],
  "rosca direta cabo":["Bicep Curl (Cable)","Rosca Direta (Cabo)"],
  "rosca direta halter":["Bicep Curl (Dumbbell)","Rosca Direta (Halter)"],
  "rosca direta":["Bicep Curl (Barbell)","Bicep Curl (Dumbbell)","Bicep Curl (Cable)","Rosca Direta (Cabo)"],
  "rosca alternada":["Bicep Curl (Dumbbell)","Rosca Alternada (Halter)"],
  "rosca simultanea":["Bicep Curl (Dumbbell)","Rosca Simultânea Halteres"],
  "rosca martelo":["Hammer Curl (Dumbbell)","Hammer Curl (Cable)","Rosca Martelo (Halter)"],
  "rosca scott":["Preacher Curl (Barbell)","Preacher Curl (Machine)","Rosca Scott (Máquina)"],
  "rosca concentrada":["Concentration Curl","Rosca Concentrada"],
  "rosca inclinada":["Incline Bicep Curl (Dumbbell)","Rosca Inclinada"],
  "rosca":["Bicep Curl (Barbell)","Bicep Curl (Dumbbell)","Rosca Direta (Cabo)"],
  // triceps
  "triceps corda":["Triceps Rope Pushdown","Tríceps na Polia com Corda"],
  "triceps polia":["Triceps Pushdown","Triceps Extension (Cable)","Tríceps na Polia com Corda"],
  "triceps na polia":["Triceps Pushdown","Triceps Rope Pushdown","Tríceps na Polia com Corda"],
  "triceps testa":["Skullcrusher (Barbell)","Skullcrusher (Dumbbell)","Tríceps Testa"],
  "triceps frances":["Triceps Extension (Dumbbell)","Triceps Extension (Cable)","Tríceps Francês"],
  "triceps coice":["Triceps Kickback (Dumbbell)","Tríceps Coice (Cabo)"],
  "triceps mergulho":["Triceps Dip","Chest Dip","Mergulho"],
  "triceps":["Triceps Rope Pushdown","Triceps Pushdown","Tríceps na Polia com Corda"],
  "mergulho":["Chest Dip","Triceps Dip","Mergulho"],
  // pernas
  "agachamento hack":["Hack Squat (Machine)","Agachamento Hack (Máquina)"],
  "agachamento smith":["Squat (Smith Machine)","Agachamento no Smith"],
  "agachamento livre":["Squat (Barbell)","Agachamento Livre"],
  "agachamento bulgaro":["Bulgarian Split Squat (Dumbbell)","Bulgarian Split Squat (Barbell)","Bulgarian Split Squat (Smith Machine)","Bulgarian Split Squat","Agachamento Búlgaro"],
  "agachamento":["Squat (Barbell)","Squat (Smith Machine)","Agachamento Hack (Máquina)"],
  "leg press 45":["Leg Press (Machine)","Leg Press 45º (Máquina)"],
  "leg press":["Leg Press (Machine)","Leg Press 45º (Máquina)"],
  "cadeira extensora":["Leg Extension (Machine)","Cadeira Extensora (Máquina)"],
  "cadeira flexora":["Seated Leg Curl (Machine)","Cadeira Flexora (Máquina)"],
  "mesa flexora":["Lying Leg Curl (Machine)","Mesa Flexora (Máquina)"],
  "cadeira abdutora":["Hip Abduction (Machine)","Cadeira Abdutora (Máquina)"],
  "cadeira adutora":["Hip Adduction (Machine)","Cadeira Adutora (Máquina)"],
  "stiff barra":["Romanian Deadlift (Barbell)","Stiff (Barra)"],
  "stiff halteres":["Romanian Deadlift (Dumbbell)","Stiff Halteres"],
  "stiff halter":["Romanian Deadlift (Dumbbell)","Stiff Halteres"],
  "stiff":["Romanian Deadlift (Barbell)","Romanian Deadlift (Dumbbell)","Stiff Halteres"],
  "levantamento terra":["Deadlift (Barbell)","Levantamento Terra"],
  "terra":["Deadlift (Barbell)","Levantamento Terra"],
  "elevacao pelvica":["Hip Thrust (Barbell)","Hip Thrust (Machine)","Elevação Pélvica (Barra)"],
  "hip thrust":["Hip Thrust (Barbell)","Hip Thrust (Machine)","Elevação Pélvica (Barra)"],
  "afundo":["Lunge (Dumbbell)","Lunge","Afundo No Smith"],
  "passada":["Lunge (Dumbbell)","Lunge","Passada"],
  "panturrilha sentado":["Seated Calf Raise","Panturrilha Sentado"],
  "panturrilha sentada":["Seated Calf Raise","Panturrilha Sentada"],
  "panturrilha em pe":["Standing Calf Raise","Calf Extension (Machine)","Panturrilha em Pé (Máquina)"],
  "panturrilha leg press":["Calf Extension (Machine)","Panturrilha no Leg Press"],
  "panturrilha":["Standing Calf Raise","Seated Calf Raise","Panturrilha em Pé (Máquina)"],
  // core
  "abdominal maquina":["Crunch (Machine)","Abdominal (Máquina)"],
  "abdominal cabo":["Cable Crunch","Abdominal no Cabo"],
  "abdominal":["Crunch","Crunch (Machine)","Abdominal (Máquina)"],
  "prancha":["Plank","Prancha"],
  "supino inclinado smith":["Incline Bench Press (Smith Machine)","Supino Inclinado (Smith)"],
  "crossover press":["Bench Press (Cable)","Crossover Press"],
  "elevacao lateral 45":["Lateral Raise (Dumbbell)","Elevação Lateral Sentado (Halter)"],
  "desenvolvimento h":["Shoulder Press (Dumbbell)","Desenvolvimento Militar (Halter)"],
  "triceps pulley":["Triceps Pushdown","Tríceps na Polia com Corda"],
  "cardio escada":["Stair Machine (Steps)","Stair Machine (Floors)","Escada"],
  "escada":["Stair Machine (Steps)","Stair Machine (Floors)","Escada"],
  "bike":["Cycling","Bike"],
  "transport":["Elliptical Trainer","Transport"],
  "gemeos leg press":["Calf Extension (Machine)","Panturrilha no Leg Press"],
  "soleo":["Seated Calf Raise","Panturrilha Sentado"],
  "pendlay row":["Bent Over Row (Barbell)","Remada Curvada (Barra)"],
  "bulgaro":["Bulgarian Split Squat (Dumbbell)","Bulgarian Split Squat (Barbell)","Bulgarian Split Squat (Smith Machine)","Bulgarian Split Squat","Agachamento Búlgaro"],
  // Antifofista planilha real names (28/12/2026)
  "remada sentado aberta":["Seated Cable Row - Bar Wide Grip","Seated Cable Row","Remada Sentada (Cabo)"],
  "remada sentado":["Seated Cable Row","Remada Sentada (Cabo)"],
  "puxada triangulo":["Lat Pulldown - Close Grip (Cable)","Lat Pulldown (Cable)","Puxada Triângulo"],
  "remada unilateral":["Single Arm Cable Row","Dumbbell Row","Remada Unilateral (Halter)"],
  "crucifixo reverso cross":["Rear Delt Reverse Fly (Cable)","Crucifixo Invertido (Cabo)"],
  "crucifixo reverso 45":["Rear Delt Reverse Fly (Dumbbell)","Crucifixo Invertido (Halter)"],
  "crucifixo reverso":["Rear Delt Reverse Fly (Dumbbell)","Rear Delt Reverse Fly (Cable)","Crucifixo Invertido (Halter)"],
  "facepull corda":["Face Pull","Face Pull (Corda)"],
  "facepull":["Face Pull"],
  "supino inclinado dinamico":["Incline Bench Press (Dumbbell)","Supino Inclinado (Halter)"],
  "cross over reverso":["Rear Delt Reverse Fly (Cable)","Crucifixo Invertido (Cabo)"],
  "elevacao lateral uni cross":["Lateral Raise (Cable)","Elevação Lateral Unilateral (Cabo)"],
  "elevacao frontal barra":["Front Raise (Barbell)","Front Raise (Dumbbell)"],
  "triceps frances corda":["Triceps Extension (Cable)","Tríceps Francês (Corda)"],
  "puxada supinada fechada":["Reverse Grip Lat Pulldown (Cable)","Puxada Supinada"],
  "pulldown corda":["Straight Arm Lat Pulldown (Cable)","Pulldown (Corda)"],
  "rosca direta w":["EZ Bar Biceps Curl","Bicep Curl (Barbell)","Rosca Direta (Barra W)"],
  "rosca reversa cross":["Reverse Grip Cable Curl","Bicep Curl (Cable)","Rosca Reversa (Cabo)"],
  // EN coach names -> official titles (PT fallback for mock/PT catalogs)
  "bench press":["Bench Press (Barbell)","Bench Press (Dumbbell)","Supino Reto (Halter)"],
  "incline bench press":["Incline Bench Press (Barbell)","Incline Bench Press (Dumbbell)","Supino Inclinado (Halter)"],
  "lat pulldown":["Lat Pulldown (Cable)","Lat Pulldown (Machine)","Puxada Alta (Cabo)"],
  "hammer curl":["Hammer Curl (Dumbbell)","Rosca Martelo (Halter)"],
  "lateral raise":["Lateral Raise (Dumbbell)","Elevação Lateral Sentado (Halter)"],
  "dumbbell shoulder press":["Shoulder Press (Dumbbell)","Desenvolvimento Militar (Halter)"],
  "shoulder press":["Shoulder Press (Dumbbell)","Overhead Press (Barbell)","Desenvolvimento Militar (Halter)"],
  "overhead press":["Overhead Press (Barbell)","Desenvolvimento Militar (Barra)"],
};

const STRINGS = {
  pt:{badge:"Companion independente",report_eyebrow:"VISÃO DO TREINO",report_title:"Relatório de treino",report_intro:"Um resumo claro da sua atividade de treino, pronto para compartilhar com seu treinador.",period:"Período analisado",hevy_history:"Histórico de treinos do Hevy",days7:"7 dias",days15:"15 dias",days30:"30 dias",sessions:"Treinos realizados",sets:"Séries válidas",exercises:"Exercícios",volume_note:"Volume estimado = carga × repetições; séries de aquecimento são excluídas.",full_report:"Relatório completo",copy_report:"Copiar relatório",copied:"Copiado!",home:"Voltar ao início",week:"Semana",view_report:"Ver relatório de treino",intro_eyebrow:"SEU TREINO, SEM COMPLICAÇÃO",intro_title:"O treino do seu coach, pronto no Hevy.",intro_text:"Traga a prescrição do seu treinador para o Hevy. Revise cada exercício e série antes de adicionar qualquer coisa à sua conta.",import_title:"Importar treino",review_note:"Revise antes de salvar",week_label:"Semana do treino (para tabelas semanais)",week_help:"Cole uma tabela do WhatsApp/Antifofista e escolha a semana que deseja importar.",file_label:"Ou envie um arquivo CSV/TSV",no_ai_note:"Sem necessidade de IA. Revise a prévia antes de criar sua rotina.",tagline:"Cole o treino do seu coach. Aprove. Ele entra no Hevy.",connect:"Conectar com o Hevy",connected:"Hevy conectado",disconnect:"Desconectar",mock_banner:"Modo demonstração: nada é escrito na sua conta; a aprovação mostra o payload exato.",connect_banner:"Você não está conectado ao Hevy: esta prévia usa um catálogo de demonstração e nada é gravado. Conecte para importar de verdade.",dry_run_not_connected:"Prévia sem conexão: este é o payload que seria enviado ao Hevy após conectar.",paste_label:"Texto do treino do coach",paste_placeholder:"Treino A - Peito e tríceps\nSupino inclinado halter 3x8-12 descanso 60s\nTríceps corda 3x12",preview_btn:"Montar preview",preview_title:"Confira antes de criar — você aprova cada exercício",routine_title:"Título da rotina",col_coach:"Coach escreveu",col_match:"Exercício no Hevy",col_conf:"Confiança",col_sets:"Séries × reps",col_rest:"Descanso",approve_btn:"Aprovar e criar rotina no Hevy",dry_run:"Dry-run (mock): este é o payload que seria enviado ao Hevy.",created:"Rotina criada no Hevy!",low_conf:"confira",no_exercises:"Não encontrei exercícios com séries×reps nesse texto. Ex.: “Supino 3x10”.",back:"← Novo treino",footer:"CoachLink é um companion independente, sem afiliação ou endosso do Hevy.",oauth_error:"Estado/código OAuth inválido. Tente conectar novamente.",file_too_large:"Arquivo maior que 2 MB.",copy_failed:"Não foi possível copiar automaticamente — selecione o texto e copie manualmente.",generic_error:"Algo deu errado ao falar com o Hevy. Tente novamente em instantes.",empty_approve:"Nenhum exercício válido para aprovar. Volte e confira a prévia.",csrf_error:"Sessão expirada ou formulário inválido. Volte ao início e tente novamente.",not_found:"Página não encontrada.",search_exercise:"Buscar outro exercício no catálogo…",create_new:"Criar exercício personalizado",custom_badge:"personalizado",no_match:"⚠ Sem match no catálogo — escolha um exercício ou crie um personalizado",unresolved:"Falta escolher o exercício de: ",create_scope_error:"Para criar um exercício novo, reconecte o Hevy concedendo a permissão de criar exercícios (modify-exercise). Depois refaça a prévia.",reconnect:"Reconectar com o Hevy",created_exercise:"Exercício criado",folder_label:"Pasta da rotina",folder_none:"Sem pasta (My Routines)",folder_new:"Criar nova pasta…",folder_new_placeholder:"Nome da nova pasta",sets_label:"Séries",reps_label:"Reps",rest_label:"Descanso",clear_search:"Limpar busca",no_results:"Nenhum exercício encontrado"},
  en:{badge:"Independent companion",report_eyebrow:"TRAINING OVERVIEW",report_title:"Training report",report_intro:"A clear summary of your training activity, ready to share with your coach.",period:"Reporting period",hevy_history:"Hevy workout history",days7:"7 days",days15:"15 days",days30:"30 days",sessions:"Workouts completed",sets:"Valid sets",exercises:"Exercises",volume_note:"Estimated volume = weight × reps; warm-up sets are excluded.",full_report:"Full report",copy_report:"Copy report",copied:"Copied!",home:"Back to home",week:"Week",view_report:"View training report",intro_eyebrow:"YOUR TRAINING, SIMPLIFIED",intro_title:"Your coach’s plan, ready in Hevy.",intro_text:"Bring your coach’s workout into Hevy. Review every exercise and prescription before anything is added to your account.",import_title:"Import a workout",review_note:"Review before saving",week_label:"Training week (for weekly tables)",week_help:"Paste a table from WhatsApp/Antifofista and choose the week you want to import.",file_label:"Or upload a CSV/TSV file",no_ai_note:"No AI required. Review the preview before creating your routine.",tagline:"Paste your coach's workout. Approve it. It lands in Hevy.",connect:"Connect with Hevy",connected:"Hevy connected",disconnect:"Disconnect",mock_banner:"Demo mode: nothing is written to your account; approval shows the exact payload.",connect_banner:"You are not connected to Hevy: this preview uses a demo catalog and nothing is saved. Connect to import for real.",dry_run_not_connected:"Not-connected preview: this is the payload that would be sent to Hevy after connecting.",paste_label:"Your coach's workout text",paste_placeholder:"Push day\nIncline bench press 3x8-12 rest 60s\nTriceps rope pushdown 3x12",preview_btn:"Build preview",preview_title:"Review before creating — you approve every exercise",routine_title:"Routine title",col_coach:"Coach wrote",col_match:"Exercise in Hevy",col_conf:"Confidence",col_sets:"Sets × reps",col_rest:"Rest",approve_btn:"Approve and create routine in Hevy",dry_run:"Dry-run (mock): this is the exact payload that would be sent to Hevy.",created:"Routine created in Hevy!",low_conf:"check",no_exercises:"No exercises with sets×reps found. E.g. “Bench press 3x10”.",back:"← New workout",footer:"CoachLink is an independent companion, not affiliated with or endorsed by Hevy.",oauth_error:"Invalid OAuth state/code. Please try connecting again.",file_too_large:"File is larger than 2 MB.",copy_failed:"Automatic copy failed — select the text and copy it manually.",generic_error:"Something went wrong talking to Hevy. Please try again shortly.",empty_approve:"No valid exercises to approve. Go back and review the preview.",csrf_error:"Session expired or invalid form. Go back to the start and try again.",not_found:"Page not found.",search_exercise:"Search the catalog for another exercise…",create_new:"Create custom exercise",custom_badge:"custom",no_match:"⚠ No catalog match — pick an exercise or create a custom one",unresolved:"Pick an exercise for: ",create_scope_error:"To create a new exercise, reconnect Hevy granting the create-exercise permission (modify-exercise). Then rebuild the preview.",reconnect:"Reconnect with Hevy",created_exercise:"Exercise created",folder_label:"Routine folder",folder_none:"No folder (My Routines)",folder_new:"Create new folder…",folder_new_placeholder:"New folder name",sets_label:"Sets",reps_label:"Reps",rest_label:"Rest",clear_search:"Clear search",no_results:"No exercises found"},
};
const t=(lang,k)=>(STRINGS[lang]||STRINGS.en)[k]||STRINGS.en[k]||k;
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function cfg(env){
  return {
    clientId: env.HEVY_CLIENT_ID||"f6e1234622509218ee17a267902e3acf",
    clientSecret: env.HEVY_CLIENT_SECRET||"",
    redirectUri: env.HEVY_REDIRECT_URI||"https://coachlink.evertonlima.net/oauth/callback",
    authorizeUrl: env.HEVY_AUTHORIZE_URL||"https://hevy.com/oauth/authorize",
    tokenUrl: env.HEVY_TOKEN_URL||"https://hevy.com/api/token",
    apiBase:(env.HEVY_API_BASE||"https://api.hevyapp.com").replace(/\/$/,""),
    scopes: env.HEVY_SCOPES||"read-workout read-routine modify-routine modify-exercise",
    mockMode: !["0","false","False"].includes(env.COACHLINK_MOCK_MODE??"1"),
    sessionSecret: env.COACHLINK_SESSION_SECRET||env.HEVY_CLIENT_SECRET||"",
  };
}

// ---------- parser + matching (port of parser/coach_parser.py) ----------
export function normalize(text){
  return text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
    .replace(/\(.*?\)/g," ").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
}
const SETS_REPS=/(\d+)\s*(?:x|×|s[ée]ries?\s*(?:de)?)\s*(\d+(?:\s*[-a]\s*\d+)?)/i;
const REST_RE=/(?:descanso|rest|pausa)\s*:?\s*(\d+)\s*['m]?\s*(\d+)?\s*(?:"|s|seg)?|(\d+)\s*(?:s|seg)\s*(?:de\s*)?(?:descanso|rest)/i;

export function parseCoachText(text){
  const lines=text.split(/\r?\n/).map(l=>l.replace(/^[\s\-•*]+|[\s\-•*]+$/g,"")).filter(Boolean);
  let title=null; const exercises=[];
  for(const ln of lines){
    const m=ln.match(SETS_REPS);
    if(!m){
      const dm=ln.match(/^(.+?)\s+(\d+)\s*(?:min(?:uto)?s?)\b(.*)$/i);
      if(dm&&/cardio|escada|bike|bicicleta|transport|esteira/i.test(dm[1])){
        exercises.push({raw_name:dm[1].trim(),sets:1,reps:"",rest_seconds:null,notes:dm[3].trim()||null,duration_seconds:parseInt(dm[2])*60});
        continue;
      }
      if(title===null&&ln.length<80) title=ln; continue;
    }
    const name=ln.slice(0,m.index).replace(/^[\s\-–—:0-9.)]+|[\s\-–—:]+$/g,"");
    let rest=null; const rm=ln.match(REST_RE);
    if(rm){
      if(rm[3]) rest=parseInt(rm[3]);
      else rest=(ln.includes("'")||ln.slice(m.index+m[0].length).includes("m"))
        ? parseInt(rm[1])*60+parseInt(rm[2]||"0") : parseInt(rm[1]);
    }
    let notes=ln.slice(m.index+m[0].length).replace(/^[\s\-–—]+/,"").replace(REST_RE,"").replace(/^[\s\-–—,;]+|[\s\-–—,;]+$/g,"");
    exercises.push({raw_name:name,sets:parseInt(m[1]),reps:m[2].replace(/\s/g,""),rest_seconds:rest,notes:notes||null});
  }
  return {title,exercises};
}
function similarity(a,b){
  if(a===b) return 1; if(!a||!b) return 0;
  const dp=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){ let prev=dp[0]; dp[0]=i;
    for(let j=1;j<=b.length;j++){ const tmp=dp[j];
      dp[j]=Math.min(dp[j]+1,dp[j-1]+1,prev+(a[i-1]===b[j-1]?0:1)); prev=tmp; } }
  return 1-dp[b.length]/Math.max(a.length,b.length);
}
// PT equipment/position words -> EN, so fuzzy scoring can bridge
// "supino inclinado halter" vs "Incline Bench Press (Dumbbell)" even
// when no alias covers the exact phrasing.
const TOKEN_EN = {halter:"dumbbell",halteres:"dumbbell",barra:"barbell",maquina:"machine",
  cabo:"cable",polia:"cable",sentado:"seated",sentada:"seated",inclinado:"incline",
  inclinada:"incline",declinado:"decline",unilateral:"single arm",reto:"flat",
  curvada:"bent over",lateral:"lateral",frontal:"front",invertido:"reverse",
  invertida:"reverse",pelvica:"hip thrust",maquinas:"machine"};
const translateTokens = norm => norm.split(" ").map(w=>TOKEN_EN[w]||w).join(" ");

// catalog: [{id,title,is_custom}] (plain title strings also accepted).
// Official templates (is_custom falsy) always win over the user's custom
// exercises at equal evidence — that is what keeps routines from being
// built out of "personalizados" when an official equivalent exists.
export function matchExercise(rawName,catalog){
  const entries=(catalog||[]).map(c=>typeof c==="string"?{title:c,is_custom:false}:c);
  const norm=normalize(String(rawName).replace(/\(\s*H\s*\)/gi," halter ").replace(/45\s*°/g,"45"));
  for(const alias of Object.keys(ALIASES).sort((x,y)=>y.length-x.length)){
    if(norm===alias||norm.startsWith(alias+" ")){
      for(const target of [].concat(ALIASES[alias])){
        const hit=entries.find(e=>e.title===target&&!e.is_custom)
               || entries.find(e=>e.title===target);
        if(hit){ const lossy=/45/.test(alias); const conf=lossy?0.82:(norm===alias?0.97:0.9); return {match:hit.title,confidence:conf,via:"alias",is_custom:!!hit.is_custom,alternatives:[],...(lossy?{note:"45° não existe no catálogo Hevy; confira a inclinação no nome/notas"}:{})}; }
      }
    }
  }
  const exact=entries.filter(e=>normalize(e.title)===norm)
    .sort((a,b)=>(a.is_custom?1:0)-(b.is_custom?1:0))[0];
  if(exact) return {match:exact.title,confidence:0.99,via:"exact",is_custom:!!exact.is_custom,alternatives:[]};
  const translated=translateTokens(norm);
  const scored=entries.map(e=>{
      const raw=Math.max(similarity(norm,normalize(e.title)),
                         similarity(translated,normalize(e.title)));
      return {e,raw,rank:raw+(e.is_custom?0:0.03)};
    }).sort((x,y)=>y.rank-x.rank);
  const best=scored[0];
  const alt=scored.slice(0,3).map(({e,raw})=>({name:e.title,is_custom:!!e.is_custom,
    confidence:Math.round(raw*100)/100}));
  if(!best||best.raw<0.55)
    return {match:null,confidence:Math.round((best?.raw||0)*100)/100,via:"fuzzy",is_custom:false,alternatives:alt};
  return {match:best.e.title,confidence:Math.round(best.raw*100)/100,via:"fuzzy",
    is_custom:!!best.e.is_custom,alternatives:alt};
}
export function buildPreview(text,catalog){
  const byTitle=new Map();
  for(const c of catalog){
    const prev=byTitle.get(c.title);
    if(!prev||(prev.is_custom&&!c.is_custom)) byTitle.set(c.title,c);
  }
  const parsed=parseCoachText(text);
  for(const ex of parsed.exercises){
    Object.assign(ex,matchExercise(ex.raw_name,catalog));
    ex.exercise_template_id=byTitle.get(ex.match||"")?.id||null;
    ex.alternatives=(ex.alternatives||[]).map(a=>({...a,exercise_template_id:byTitle.get(a.name)?.id||null}));
    ex.needs_check=ex.confidence<0.8||!ex.exercise_template_id;
  }
  return parsed;
}
// Reverse alias index: PT keywords that should find a catalog title in
// manual search (typing "supino" must surface "Bench Press (Barbell)").
export function catalogKeywords(title){
  const words=[];
  for(const [alias,targets] of Object.entries(ALIASES))
    if([].concat(targets).includes(title)) words.push(alias);
  return words.join(" ");
}
export function buildRoutinePayload(title,exercises,folderId=null){
  const out=[];
  for(const ex of exercises){
    if(!ex.exercise_template_id) continue;
    const m=/^(\d+)[-a](\d+)$/.exec(ex.reps||"");
    const rng=m?{start:+m[1],end:+m[2]}:null;
    const sets=Array.from({length:ex.sets||1},()=>({type:"normal",weight_kg:null,
      reps:rng?null:(/^\d+$/.test(ex.reps||"")?+ex.reps:null),distance_meters:null,
      duration_seconds:ex.duration_seconds??null,custom_metric:null,rep_range:rng}));
    out.push({exercise_template_id:ex.exercise_template_id,superset_id:null,
      rest_seconds:ex.rest_seconds??null,notes:ex.notes??null,sets});
  }
  return {routine:{title:title||"CoachLink routine",folder_id:folderId??null,
    notes:"Imported with CoachLink from coach text (approved in preview).",exercises:out}};
}

// ---------- session cookie (AES-GCM) ----------
const enc=new TextEncoder(), dec=new TextDecoder();
const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
async function sessionKey(secret){
  const hash=await crypto.subtle.digest("SHA-256",enc.encode("coachlink-session:"+secret));
  return crypto.subtle.importKey("raw",hash,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function sealSession(secret,data){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},await sessionKey(secret),enc.encode(JSON.stringify(data)));
  const out=new Uint8Array(iv.length+ct.byteLength); out.set(iv); out.set(new Uint8Array(ct),iv.length);
  return b64u(out.buffer);
}
async function openSession(secret,value){
  try{
    const raw=unb64u(value);
    const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:raw.slice(0,12)},await sessionKey(secret),raw.slice(12));
    return JSON.parse(dec.decode(pt));
  }catch{ return null; }
}


// Signed stateless OAuth state (28/12): the old flow kept state only in the
// session cookie, so starting login in an in-app browser and finishing in
// Safari (or a second tab overwriting the cookie) failed with "invalid
// OAuth state". A signed, expiring state needs no cookie to verify; the
// callback sets the session cookie in whichever browser completes it.
const OAUTH_STATE_SEEN=new Set();
async function oauthStateKey(secret){
  const hash=await crypto.subtle.digest("SHA-256",enc.encode("coachlink-oauth-state:"+secret));
  return crypto.subtle.importKey("raw",hash,{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
}
export async function makeOAuthState(secret,next,lang,now=Date.now(),opts={}){
  const payload=b64u(enc.encode(JSON.stringify({n:b64u(crypto.getRandomValues(new Uint8Array(16)).buffer),exp:now+10*60*1000,next:next||"/",lang:lang||"en",...(opts.pwa?{pwa:1}:{})})).buffer);
  const sig=await crypto.subtle.sign("HMAC",await oauthStateKey(secret),enc.encode(payload));
  return payload+"."+b64u(sig);
}
export async function verifyOAuthState(secret,state,now=Date.now()){
  try{
    const [payload,sig]=String(state||"").split(".");
    if(!payload||!sig) return null;
    const ok=await crypto.subtle.verify("HMAC",await oauthStateKey(secret),unb64u(sig),enc.encode(payload));
    if(!ok) return null;
    const data=JSON.parse(dec.decode(unb64u(payload)));
    if(!data.n||!(data.exp>now)) return null;
    if(OAUTH_STATE_SEEN.has(data.n)) return null;
    OAUTH_STATE_SEEN.add(data.n);
    if(OAUTH_STATE_SEEN.size>500) OAUTH_STATE_SEEN.delete(OAUTH_STATE_SEEN.values().next().value);
    return data;
  }catch{ return null; }
}

export async function peekOAuthStateLang(secret,state){
  try{
    const [payload,sig]=String(state||"").split(".");
    if(!payload||!sig) return null;
    const ok=await crypto.subtle.verify("HMAC",await oauthStateKey(secret),unb64u(sig),enc.encode(payload));
    if(!ok) return null;
    const data=JSON.parse(dec.decode(unb64u(payload)));
    return ["pt","en"].includes(data.lang)?data.lang:null;
  }catch{ return null; }
}
// PWA session transfer (28/12): on iOS the installed (standalone) web app
// has storage isolated from Safari, and navigating to hevy.com leaves the
// PWA for Safari — so OAuth completes in Safari and the PWA stays logged
// out. There is no server-side store (no KV/D1), so the callback hands the
// user a sealed, single-use, 10-minute transfer code (same AES-GCM seal as
// the session cookie) to paste back into the installed app, which then sets
// its own session cookie. The code is a bearer credential until redeemed:
// short expiry + single-use nonce, never in a URL.
const TRANSFER_SEEN=new Set();
export async function makeTransferCode(secret,tokens,lang,now=Date.now()){
  return sealSession(secret,{kind:"pwa-transfer",tokens,lang:lang||"en",
    n:b64u(crypto.getRandomValues(new Uint8Array(16)).buffer),exp:now+10*60*1000});
}
export async function redeemTransferCode(secret,code,now=Date.now()){
  const data=secret&&code?await openSession(secret,String(code).trim()):null;
  if(!data||data.kind!=="pwa-transfer"||!data.tokens?.access_token||!data.n||!(data.exp>now)) return null;
  if(TRANSFER_SEEN.has(data.n)) return null;
  TRANSFER_SEEN.add(data.n);
  if(TRANSFER_SEEN.size>500) TRANSFER_SEEN.delete(TRANSFER_SEEN.values().next().value);
  return data;
}
// ---------- Hevy client ----------
const HEVY_READ_CACHE = new Map();
const HEVY_READ_IN_FLIGHT = new Map();
function workoutCacheTtl(){
  const timeZone="America/Sao_Paulo", now=new Date();
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now).filter(p=>p.type!=="literal").map(p=>[p.type,Number(p.value)]));
  const nextMidnightUtc=Date.UTC(parts.year,parts.month-1,parts.day+1,0,0,0);
  const probe=new Date(nextMidnightUtc);
  const zoned=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(probe).filter(p=>p.type!=="literal").map(p=>[p.type,Number(p.value)]));
  const representedUtc=Date.UTC(zoned.year,zoned.month-1,zoned.day,zoned.hour,zoned.minute,zoned.second);
  return Math.max(1000,nextMidnightUtc-(representedUtc-probe.getTime())-Date.now());
}
async function invalidateExerciseTemplateCache(accessToken){
  const digest=await crypto.subtle.digest("SHA-256",enc.encode(`Bearer ${accessToken||""}`));
  const tokenKey=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
  const prefix=tokenKey+":";
  for(const key of HEVY_READ_CACHE.keys()) if(key.startsWith(prefix)&&key.includes("/v1/exercise_templates")) HEVY_READ_CACHE.delete(key);
}
export async function hevyRequest(url,{method="GET",headers={},body=null}={}){
  const workoutRead=method==="GET" && url.includes("/v1/workouts");
  const templateRead=method==="GET" && url.includes("/v1/exercise_templates");
  const eligibleForCache=workoutRead||templateRead;
  const cacheable=eligibleForCache && headers["X-CoachLink-Refresh"]!=="1";
  let cacheKey=null;
  if(eligibleForCache){
    const digest=await crypto.subtle.digest("SHA-256",enc.encode(headers.Authorization||""));
    const tokenKey=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
    cacheKey=tokenKey+":"+url;
    if(cacheable){
      const cached=HEVY_READ_CACHE.get(cacheKey);
      if(cached && cached.expiresAt>Date.now()) return JSON.parse(cached.value);
      // Expired entry is kept as stale-if-error fallback (sticker/report
      // keep working through a transient Hevy outage instead of erroring).
      const pending=HEVY_READ_IN_FLIGHT.get(cacheKey);
      if(pending) return pending;
    }
  }
  const outboundHeaders={...headers};
  delete outboundHeaders["X-CoachLink-Refresh"];
  delete outboundHeaders["x-coachlink-refresh"];
  const requestPromise=(async()=>{
    let resp;
    for(let attempt=0;attempt<2;attempt++){
      resp=await fetch(url,{method,headers:outboundHeaders,body});
      if(resp.status!==429 || method!=="GET" || attempt===1) break;
      const raw=resp.headers.get("Retry-After");
      let delay=raw==null?500:(/^\d+(?:\.\d+)?$/.test(raw)?Number(raw)*1000:Math.max(0,Date.parse(raw)-Date.now()));
      if(!Number.isFinite(delay)||delay<0) delay=500;
      if(delay>2000) break;
      await new Promise(resolve=>setTimeout(resolve,delay));
    }
    const text=await resp.text();
    let json={}; try{ json=text?JSON.parse(text):{}; }catch{ /* non-JSON */ }
    if(!resp.ok){
      // Surface Hevy's own error detail (sanitized, truncated) — a bare
      // "400" hid the pageSize cap on 28/12 and cost a full import attempt.
      const rawDetail=String(json?.error||json?.message||"").replace(/https?:\/\/\S+/g,"").replace(/\s+/g," ").trim().slice(0,160);
      const err=new Error(`Hevy API request failed (${resp.status})${rawDetail?": "+rawDetail:""}`);
      err.status=resp.status; err.detail=rawDetail||null; err.retryAfter=resp.headers.get("Retry-After"); throw err;
    }
    if(text&&!Object.keys(json).length) json={_raw:text.trim()};
    if(cacheKey){
      HEVY_READ_CACHE.set(cacheKey,{value:JSON.stringify(json),expiresAt:Date.now()+workoutCacheTtl()});
      while(HEVY_READ_CACHE.size>120) HEVY_READ_CACHE.delete(HEVY_READ_CACHE.keys().next().value);
    }
    return json;
  })();
  if(cacheable) HEVY_READ_IN_FLIGHT.set(cacheKey,requestPromise);
  try{return await requestPromise;}
  catch(err){
    // Stale-if-error for cached reads (workouts/templates): transient
    // failures (429/5xx/network) serve the last good copy; auth failures
    // (401/403) still surface so the user reconnects instead of silently
    // seeing old data forever.
    if(cacheKey && err?.status!==401 && err?.status!==403){
      const stale=HEVY_READ_CACHE.get(cacheKey);
      if(stale) return JSON.parse(stale.value);
    }
    throw err;
  }
  finally{if(cacheable&&HEVY_READ_IN_FLIGHT.get(cacheKey)===requestPromise) HEVY_READ_IN_FLIGHT.delete(cacheKey);}
}
const stamp=tok=>({...tok,expires_at:Date.now()/1000+(+tok.expires_in||3600)-60});
async function tokenRequest(c,params){
  return stamp(await hevyRequest(c.tokenUrl,{method:"POST",
    headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({...params,client_id:c.clientId,client_secret:c.clientSecret})}));
}
// Deduplicate refreshes within a Worker isolate. The map key is a digest,
// never the raw refresh token. Cloudflare may run multiple isolates, so this
// is a best-effort local coordination layer rather than a global lock.
const REFRESH_IN_FLIGHT = new Map();
export async function ensureFresh(c,tokens){
  if(tokens.expires_at>Date.now()/1000) return tokens;
  if(tokens.refresh_token){
    const digest=await crypto.subtle.digest("SHA-256",enc.encode(tokens.refresh_token));
    const key=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
    let pending=REFRESH_IN_FLIGHT.get(key);
    if(!pending){
      pending=tokenRequest(c,{grant_type:"refresh_token",refresh_token:tokens.refresh_token})
        .then(fresh=>{fresh.refresh_token??=tokens.refresh_token;return fresh;})
        .finally(()=>REFRESH_IN_FLIGHT.delete(key));
      REFRESH_IN_FLIGHT.set(key,pending);
    }
    return pending;
  }
  throw new Error("Access token expired and no refresh token; reconnect Hevy.");
}
async function exerciseCatalog(c,tokens,maxPages=10){
  // Bounded: 10 pages x 100 = 1000 templates. An unbounded catalog scan is
  // part of how a large account blew the Worker subrequest budget (28/12).
  const catalog=[]; let page=1;
  while(page<=maxPages){
    const resp=await hevyRequest(`${c.apiBase}/v1/exercise_templates?page=${page}&pageSize=100`,
      {headers:{Authorization:`Bearer ${tokens.access_token}`}});
    catalog.push(...(resp.exercise_templates||[]));
    if(page>=(+resp.page_count||1)) return catalog;
    page++;
  }
  return catalog;
}
async function reportExerciseData(c,tokens,workouts){
  const ids=[...new Set((workouts||[]).flatMap(w=>(w.exercises||[]).map(e=>e.exercise_template_id).filter(Boolean).map(String)))];
  const templates=[];
  for(let offset=0;offset<ids.length;offset+=4){
    const batch=ids.slice(offset,offset+4);
    const results=await Promise.all(batch.map(async id=>{
      const template=await hevyRequest(`${c.apiBase}/v1/exercise_templates/${encodeURIComponent(id)}`,{
        headers:{Authorization:`Bearer ${tokens.access_token}`}
      });
      return template?.exercise_template||template?.exercise||template;
    }));
    for(const template of results) if(template?.id!=null) templates.push(template);
  }
  return {templates,historyMaxLoads:{}};
}
// Hevy pageSize caps: routines/routine_folders max 10, exercise_templates
// max 100. Exceeding a cap is a hard 400 ("pageSize must be less than or
// equal to 10"), not a clamp — pageSize=100 here failed all 6 routines of
// week 1 on 28/12 before any create was attempted.
async function routineFolders(c,tokens){
  const folders=[]; let page=1;
  while(true){
    const resp=await hevyRequest(`${c.apiBase}/v1/routine_folders?page=${page}&pageSize=10`,
      {headers:{Authorization:`Bearer ${tokens.access_token}`}});
    folders.push(...(resp.routine_folders||[]));
    if(page>=(+resp.page_count||1)) return folders;
    page++;
  }
}
// Bounded scans for cycle import: Hevy offers no folder/title filter and
// caps pageSize at 10, so "list everything" on a large account (hundreds
// of routines/folders) exceeds the ~50 free-plan Worker subrequests
// before creating anything — the third 28/12 failure (0 created). New
// folders land at index 0 and routines are grouped by folder, so the
// target is on the first pages in the realistic resume case; scans stop
// early when found and report `truncated` instead of paging forever.
const CYCLE_FOLDER_SCAN_PAGES=3;   // 30 most recent folders
const CYCLE_ROUTINE_SCAN_PAGES=2;  // 20 routines, grouped by folder
async function findRoutineFolder(c,tokens,title,maxPages=CYCLE_FOLDER_SCAN_PAGES){
  for(let page=1;page<=maxPages;page++){
    const resp=await hevyRequest(`${c.apiBase}/v1/routine_folders?page=${page}&pageSize=10`,
      {headers:{Authorization:`Bearer ${tokens.access_token}`}});
    const found=(resp.routine_folders||[]).find(f=>normalize(f.title)===normalize(title));
    if(found) return {id:found.id,title:found.title,truncated:false};
    if(page>=(+resp.page_count||1)) return {id:null,truncated:false};
  }
  return {id:null,truncated:true};
}
async function listRoutinesBounded(c,tokens,folderId,expectedTitles=[],maxPages=CYCLE_ROUTINE_SCAN_PAGES){
  const wanted=new Set(expectedTitles.map(normalize));
  const routines=[];
  for(let page=1;page<=maxPages;page++){
    const resp=await hevyRequest(`${c.apiBase}/v1/routines?page=${page}&pageSize=10`,
      {headers:{Authorization:`Bearer ${tokens.access_token}`}});
    for(const r of resp.routines||[])
      if(String(r.folder_id??r.folder?.id??"")===String(folderId??"")) routines.push(r);
    const found=new Set(routines.map(r=>normalize(r.title)));
    if([...wanted].every(t=>found.has(t))) return {routines,truncated:false};
    if(page>=(+resp.page_count||1)) return {routines,truncated:false};
  }
  return {routines,truncated:true};
}
async function createRoutineFolder(c,tokens,title,knownFolders=null){
  const existing=(knownFolders||await routineFolders(c,tokens)).find(f=>normalize(f.title)===normalize(title));
  if(existing) return existing.id;
  const result=await hevyRequest(`${c.apiBase}/v1/routine_folders`,{method:"POST",
    headers:{Authorization:`Bearer ${tokens.access_token}`,"Content-Type":"application/json"},
    body:JSON.stringify({routine_folder:{title}})});
  const id=result.routine_folder?.id??result.id;
  if(id==null) throw new Error("Hevy did not return the new folder id");
  return id;
}
const mockCatalog=()=>MOCK_TITLES.map((title,i)=>({id:`mock-${String(i).padStart(3,"0")}`,title,is_custom:false}));

// Custom exercise creation (POST /v1/exercise_templates, scope modify-exercise).
export function guessExerciseMeta(title){
  const n=normalize(title);
  const equipment=/halter|dumbbell/.test(n)?"dumbbell":/barra|barbell/.test(n)?"barbell":
    /maquina|machine|smith/.test(n)?"machine":/kettlebell/.test(n)?"kettlebell":
    /elastico|resistance band/.test(n)?"resistance_band":"other";
  const muscle=/desenvolvimento|shoulder|ombro|elevacao|overhead/.test(n)?"shoulders":
    /supino|peito|chest|crucifixo|fly/.test(n)?"chest":
    /rosca|curl|biceps/.test(n)?"biceps":/triceps/.test(n)?"triceps":
    /puxada|barra fixa|pull|lat/.test(n)?"lats":/remada|row/.test(n)?"upper_back":
    /agachamento|squat|leg press|extensora/.test(n)?"quadriceps":
    /stiff|flexora|hamstring|terra|deadlift/.test(n)?"hamstrings":
    /panturrilha|calf/.test(n)?"calves":/abdominal|abs|prancha|plank/.test(n)?"abdominals":
    /encolhimento|shrug|trapezio/.test(n)?"traps":/elevacao pelvica|glute|hip thrust/.test(n)?"glutes":"other";
  return {exercise_type:"weight_reps",equipment_category:equipment,muscle_group:muscle,other_muscles:[]};
}
async function createCustomExercise(c,tokens,title,knownCatalog=null){
  const catalog=knownCatalog||await exerciseCatalog(c,tokens);
  const existing=catalog.find(x=>normalize(x.title)===normalize(title));
  if(existing) return existing.id;
  const result=await hevyRequest(`${c.apiBase}/v1/exercise_templates`,{method:"POST",
    headers:{Authorization:`Bearer ${tokens.access_token}`,"Content-Type":"application/json"},
    body:JSON.stringify({exercise:{title,...guessExerciseMeta(title)}})});
  await invalidateExerciseTemplateCache(tokens.access_token);
  const id=result.id||result._raw||result.exercise_template_id;
  if(!id) throw new Error("Hevy did not return the new exercise id");
  return String(id).replace(/^"|"$/g,"");
}

// ---------- HTTP ----------
async function readBodyLimited(request, maxBytes){
  const declared=Number(request.headers.get("Content-Length"));
  if(Number.isFinite(declared)&&declared>maxBytes) return null;
  if(!request.body) return new Uint8Array();
  const reader=request.body.getReader(), chunks=[];
  let total=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done) break;
      total+=value.byteLength;
      if(total>maxBytes){ await reader.cancel(); return null; }
      chunks.push(value);
    }
  }finally{ reader.releaseLock(); }
  const body=new Uint8Array(total); let offset=0;
  for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.byteLength;}
  return body;
}

const CSS=`:root{color-scheme:dark;--bg:#090d12;--surface:#111821;--surface-2:#151f2b;--surface-3:#1b2837;--line:#263445;--text:#f4f7fb;--muted:#9aa9ba;--subtle:#718195;--accent:#4c91ff;--accent-strong:#2878f0;--accent-soft:rgba(76,145,255,.12);--success:#43c98b;--warning:#f2bd62;--danger:#f07878;--radius:18px;--shadow:0 18px 50px rgba(0,0,0,.22)}
*{box-sizing:border-box}
html{min-height:100%;background:var(--bg);scroll-behavior:smooth}
body{margin:0;padding:30px 20px 52px;background:radial-gradient(ellipse at 50% -18%,rgba(42,104,180,.16),transparent 48%),var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;font-size:15px;line-height:1.6;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
.wrap{width:min(100%,920px);margin:0 auto}
header{display:flex;align-items:center;gap:13px;margin:0 0 28px;padding:0 2px}
.brand-link{display:flex;align-items:center;gap:13px;color:var(--text);text-decoration:none;flex:none}.brand-link:hover{color:var(--text);opacity:.92}.brand-icon{display:block;width:46px;height:46px;flex:none;border-radius:14px;box-shadow:0 8px 24px rgba(36,112,220,.22)}
.mark svg{width:24px;height:24px;stroke:#fff;fill:none;stroke-width:2.2;stroke-linecap:round}
h1{font-size:25px;line-height:1.1;font-weight:800;letter-spacing:-.8px;margin:0}
h1 .for-hevy{color:#90a2b7;font-size:14px;font-weight:600;letter-spacing:0;margin-left:3px}
.language-switch{display:flex;gap:8px;align-items:center;margin-left:2px;font-size:12px;font-weight:700}.language-switch a{color:#9fc4ff;padding:6px 8px;border:1px solid var(--line);border-radius:8px}.language-switch a:hover{background:var(--accent-soft)}
.badge{margin-left:auto;color:#9fc4ff;background:var(--accent-soft);border:1px solid rgba(76,145,255,.22);border-radius:999px;padding:6px 11px;font-size:10px;font-weight:700;letter-spacing:.09em;text-transform:uppercase}
main{background:linear-gradient(180deg,rgba(21,31,43,.98),rgba(15,23,32,.98));border:1px solid var(--line);border-radius:22px;padding:30px;box-shadow:var(--shadow)}
h2{font-size:23px;line-height:1.25;font-weight:700;letter-spacing:-.55px;margin:0 0 10px}
h3{font-size:16px;line-height:1.3;margin:0 0 8px}
p{margin:10px 0}
a{color:#8dbaff;text-decoration:none;font-weight:600}
a:hover{color:#c0d9ff;text-decoration:none}
.hero{padding:4px 0 22px;margin-bottom:22px;border-bottom:1px solid var(--line)}
.eyebrow{display:inline-flex;align-items:center;gap:7px;color:#8dbaff;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin-bottom:10px}
.hero h2{font-size:clamp(26px,4vw,36px);letter-spacing:-1.1px;max-width:650px;margin-bottom:9px}
.hero p{color:var(--muted);max-width:650px;margin:0;font-size:15px}
.section-head{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:24px 0 10px}
.section-head h3{margin:0}
.import-section-head{margin:32px 0 16px;gap:12px;align-items:baseline}
.import-section-head h3{font-size:clamp(23px,5vw,27px);font-weight:800;letter-spacing:-.65px;color:#f1f5fb}
.import-section-head .section-note{font-size:12px}
.section-note{color:var(--subtle);font-size:12px}
.status-row{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:13px 15px;background:rgba(255,255,255,.025);border:1px solid var(--line);border-radius:13px;margin:0 0 18px}
.status-row p{margin:0}
.status-connected{display:inline-flex;align-items:center;gap:8px;color:var(--success);font-weight:700}
.status-dot{width:8px;height:8px;border-radius:50%;background:var(--success);box-shadow:0 0 0 4px rgba(67,201,139,.12)}
form{margin:0}
label{display:block;color:#dce5ef;font-size:13px;font-weight:700;margin:18px 0 7px}
textarea,input,select{width:100%;padding:12px 14px;border-radius:11px;border:1px solid #304155;background:#0d151f;color:var(--text);font:inherit;font-size:14px;transition:border-color .15s,box-shadow .15s}
textarea{resize:vertical;min-height:190px;line-height:1.65}
textarea::placeholder,input::placeholder{color:#65768a}
textarea:focus,input:focus,select:focus{outline:0;border-color:var(--accent);box-shadow:0 0 0 3px rgba(76,145,255,.14)}
input[type=file]{padding:10px;color:var(--muted);font-size:13px}
input[type=file]::file-selector-button{border:1px solid #3b526d;background:#1b2c40;color:#dceaff;border-radius:8px;padding:8px 11px;margin-right:12px;font:inherit;font-weight:600;cursor:pointer}
.helper{color:var(--muted);font-size:12px;margin:7px 0 0}
.form-grid{display:grid;grid-template-columns:minmax(0,1fr) 190px;gap:14px;align-items:end}
.form-grid label{margin-top:16px}
.action-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:20px}
button,a.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;background:linear-gradient(180deg,#4d96ff,#2878ed);color:white;border:1px solid rgba(145,190,255,.22);padding:12px 20px;border-radius:11px;cursor:pointer;font:inherit;font-size:14px;font-weight:700;line-height:1.2;text-decoration:none;box-shadow:0 7px 18px rgba(31,111,225,.18);transition:filter .15s,transform .15s}
button:hover,a.btn:hover{filter:brightness(1.08);text-decoration:none}
button:active,a.btn:active{transform:translateY(1px)}
a.btn.secondary,button.secondary{background:#172433;border:1px solid #34485f;color:#d8e7f8;box-shadow:none}
.text-link{font-size:13px}
.divider{height:1px;background:var(--line);margin:24px 0}
.banner{background:rgba(242,189,98,.09);border:1px solid rgba(242,189,98,.25);color:#f1ca88;padding:12px 14px;border-radius:12px;font-size:13px;margin:0 0 18px}
.warn{color:var(--warning);font-weight:600}
.note{color:var(--muted);font-size:13px;font-weight:400}
.ok{color:var(--success);font-weight:700}
.table-wrap{overflow-x:auto;margin:16px 0 20px;border:1px solid var(--line);border-radius:13px}
table{width:100%;min-width:650px;border-collapse:collapse;background:rgba(8,14,21,.28)}
th{font-size:10px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#8fa1b5;text-align:left;padding:13px 11px;border-bottom:1px solid var(--line);background:#111c28}
td{font-size:13px;padding:12px 11px;border-bottom:1px solid rgba(38,52,69,.72);vertical-align:middle}
tr:last-child td{border-bottom:0}
td select{font-weight:600;color:#b9d5ff;min-width:180px;padding:9px}
td input{width:4.5rem;padding:8px;text-align:center;font-weight:600}
pre{background:#0b131d;border:1px solid var(--line);padding:16px;border-radius:12px;overflow:auto;font-size:12px;color:#c8d7e8}
.small{color:var(--muted);font-size:12px}
footer{margin-top:18px;padding:0 4px}
footer p{color:#718195;font-size:11px}
.report-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:20px 0}
.stat{padding:15px;background:#0d1722;border:1px solid var(--line);border-radius:13px}
.stat strong{display:block;font-size:25px;line-height:1.2;letter-spacing:-.7px}
.stat span{display:block;color:var(--muted);font-size:11px;margin-top:5px}
.periods{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}
.periods a{padding:8px 13px;background:#172433;border:1px solid #34485f;border-radius:9px;font-size:12px}
.periods a.active{background:var(--accent-soft);border-color:rgba(76,145,255,.55);color:#b9d5ff}

.preview-list{margin:16px 0 20px}
.preview-head,.preview-row{display:grid;grid-template-columns:minmax(130px,.75fr) minmax(280px,1.45fr) 92px minmax(238px,1fr);grid-template-areas:"coach match conf rx";gap:16px;align-items:start}
.preview-head{padding:0 16px 8px;font-size:10px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#8fa1b5}
.preview-row{background:linear-gradient(180deg,rgba(27,40,55,.72),rgba(17,24,33,.92));border:1px solid var(--line);border-radius:15px;padding:16px;margin-bottom:12px;box-shadow:0 8px 24px rgba(0,0,0,.14)}
.coach-cell{grid-area:coach;padding-top:9px;min-width:0}
.coach-cell strong{display:block;font-size:14px;line-height:1.4;font-weight:700;overflow-wrap:anywhere}
.match-cell{grid-area:match;min-width:0}
.match-cell select{width:100%;min-height:44px;padding:10px 12px;font-weight:600;color:#c4dcff;background:#0d1724}
.cell-label{display:none;font-size:10px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#8fa1b5;margin-bottom:7px}
.conf-cell{grid-area:conf;padding-top:7px;text-align:center}
.conf-chip{display:inline-flex;align-items:center;justify-content:center;min-width:58px;padding:6px 10px;border-radius:999px;background:var(--accent-soft);border:1px solid rgba(76,145,255,.28);color:#b9d5ff;font-size:13px;font-weight:800;line-height:1}
.conf-via{display:block;color:var(--subtle);font-size:11px;margin-top:6px}
.rx-cell{grid-area:rx;display:grid;grid-template-columns:1fr 1.25fr 1fr;gap:8px;align-items:end}
.rx-field{display:flex;flex-direction:column;justify-content:flex-end;min-width:0}
.rx-field label{margin:0 0 7px;text-align:center;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8fa1b5;white-space:nowrap;line-height:1.2}
.rx-field input{width:100%;height:44px;padding:10px 6px;text-align:center;font-weight:700;background:#0d1724}
.ex-picker{position:relative;margin-top:8px}
.ex-search-wrap{position:relative}
.ex-search-icon{position:absolute;left:12px;top:50%;width:17px;height:17px;transform:translateY(-50%);stroke:#7f93aa;fill:none;stroke-width:2.2;stroke-linecap:round;pointer-events:none}
input.ex-search{width:100%;min-height:44px;padding:11px 40px 11px 38px;text-align:left;font-weight:500;background:#0b141f;border-color:#2b3d52}
input.ex-search::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none}
.ex-clear{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:32px;height:32px;min-height:32px;padding:0;border:0;border-radius:8px;background:transparent;color:#9aa9ba;box-shadow:none;font-size:18px;line-height:1}
.ex-clear:hover{background:rgba(255,255,255,.06);color:#fff;filter:none}
.ex-clear[hidden]{display:none}
.ex-results{position:fixed;z-index:60;max-height:300px;overflow-y:auto;overscroll-behavior:contain;background:#101b28;border:1px solid #38506e;border-radius:13px;padding:5px;box-shadow:0 18px 44px rgba(0,0,0,.48)}
.ex-results[hidden]{display:none}
button.ex-option{display:flex;width:100%;min-height:46px;align-items:center;justify-content:space-between;gap:14px;padding:9px 11px;border:0;border-radius:9px;background:transparent;color:var(--text);box-shadow:none;text-align:left;font-size:13px;font-weight:600;line-height:1.3}
button.ex-option:hover,button.ex-option.active{background:rgba(76,145,255,.16);color:#fff;filter:none}
button.ex-option:active{transform:none}
.ex-option-main{min-width:0}
.ex-option-title{display:block;overflow-wrap:anywhere}
.ex-option-meta{display:block;margin-top:2px;color:var(--muted);font-size:11px;font-weight:500;text-transform:capitalize}
.ex-option-check{flex:none;color:#8dbaff;font-size:12px;font-weight:800}
.ex-empty{padding:13px 11px;color:var(--muted);font-size:13px}
button.ex-create{color:#9fc4ff;border-top:1px solid var(--line);border-radius:0 0 9px 9px;margin-top:5px;padding-top:12px}
.ex-create-plus{display:inline-grid;place-items:center;width:22px;height:22px;flex:none;border-radius:50%;background:var(--accent-soft);border:1px solid rgba(76,145,255,.35);font-size:16px;line-height:1}
@media(max-width:820px){.preview-head{display:none}.preview-row{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"coach conf" "match match" "rx rx";gap:13px 12px;padding:15px}.coach-cell{padding-top:2px}.conf-cell{padding-top:0;text-align:right}.cell-label{display:block}.rx-cell{gap:8px}.rx-field label{font-size:9px;letter-spacing:.04em}.ex-results{max-height:min(320px,55vh)}}
@media(max-width:640px){header{flex-wrap:wrap}.badge{order:3;margin-left:0}body{padding:18px 12px 32px}.wrap{width:100%}header{margin-bottom:18px}h1{font-size:22px}.badge{font-size:9px;padding:5px 8px}main{padding:20px 16px;border-radius:17px}.hero h2{font-size:28px}.form-grid{grid-template-columns:1fr;gap:0}.action-row{align-items:stretch}.action-row button,.action-row a.btn{width:100%}.report-stats{gap:8px}.stat{padding:12px 10px}.stat strong{font-size:21px}.stat span{font-size:10px}}
.report-cta-panel{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:19px 20px;margin:0 0 26px;border:1px solid rgba(76,145,255,.36);border-radius:16px;background:linear-gradient(115deg,rgba(42,103,179,.18),rgba(13,23,34,.9));box-shadow:0 12px 28px rgba(0,0,0,.16)}
.report-cta-panel .eyebrow{margin-bottom:5px}.report-cta-panel h3{font-size:18px;margin:0 0 4px}.report-cta-panel p{color:var(--muted);font-size:13px;margin:0;max-width:520px}.report-cta-button{white-space:nowrap;flex:none}
.report-summary-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:20px 0 26px}
.report-stat{min-width:0;padding:15px;background:#0d1722;border:1px solid var(--line);border-radius:13px}
.report-stat>span,.report-stat small{display:block;color:var(--muted);font-size:11px}.report-stat strong{display:block;margin:5px 0 3px;font-size:clamp(19px,2.5vw,26px);line-height:1.2;letter-spacing:-.6px;overflow-wrap:anywhere}.report-stat strong em{font-size:12px;font-style:normal;color:var(--muted)}
.report-section{margin:28px 0}.exercise-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}
.exercise-card{padding:15px;border:1px solid var(--line);border-radius:14px;background:linear-gradient(180deg,rgba(27,40,55,.72),rgba(13,21,31,.92));min-width:0}
.exercise-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.exercise-title-wrap{min-width:0}.exercise-title-wrap h4{font-size:14px;line-height:1.35;margin:0 0 4px;overflow-wrap:anywhere}.exercise-meta{font-size:11px;color:var(--muted)}
.progress-pill{display:inline-flex;flex:none;padding:5px 8px;border-radius:999px;font-size:10px;font-weight:700;background:#202d3b;color:#c2d0df;border:1px solid #34485f}
.progress-pill.up{background:rgba(67,201,139,.1);border-color:rgba(67,201,139,.3);color:#7fe0b2}.progress-pill.down{background:rgba(240,120,120,.1);border-color:rgba(240,120,120,.3);color:#f3a0a0}.progress-pill.mixed{background:rgba(242,189,98,.1);border-color:rgba(242,189,98,.3);color:#f2cb85}
.exercise-comparison{display:grid;grid-template-columns:minmax(0,1fr) 20px minmax(0,1fr);align-items:center;gap:8px;padding:13px 0 11px;margin-top:8px;border-bottom:1px solid rgba(38,52,69,.8)}
.exercise-comparison>div:not(.comparison-arrow){min-width:0}.exercise-comparison span{display:block;color:var(--subtle);font-size:9px;font-weight:800;letter-spacing:.09em}.exercise-comparison strong{display:block;font-size:13px;margin:4px 0;overflow-wrap:anywhere}.exercise-comparison small{display:block;color:var(--muted);font-size:10px}.comparison-arrow{text-align:center;color:#7891ad}
.exercise-stats{display:flex;justify-content:space-between;gap:10px;padding-top:10px;color:var(--muted);font-size:10px}.exercise-stats strong{color:var(--text);font-size:11px;margin-left:4px}
.workout-list{border:1px solid var(--line);border-radius:13px;overflow:hidden}.workout-row{display:grid;grid-template-columns:90px minmax(0,1fr) 58px;gap:12px;align-items:center;padding:11px 13px;border-bottom:1px solid rgba(38,52,69,.72);font-size:12px}.workout-row:last-child{border-bottom:0}.workout-row span{color:var(--muted)}.workout-row strong{overflow-wrap:anywhere}
.report-insights{margin:22px 0}.insight-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.insight-item{min-width:0;padding:14px;border:1px solid var(--line);border-radius:12px;background:rgba(8,14,21,.3)}.insight-item span{display:block;color:var(--muted);font-size:11px;margin-bottom:5px}.insight-item strong{display:block;overflow-wrap:anywhere;font-size:14px;line-height:1.35}.share-panel{padding:18px;border:1px solid var(--line);border-radius:15px;background:rgba(8,14,21,.35)}.share-panel h3{margin:0 0 4px}.share-panel .eyebrow{margin-bottom:5px}.share-panel textarea{min-height:230px;margin-top:12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.55}
.empty-state{padding:16px;border:1px dashed var(--line);border-radius:12px;color:var(--muted);font-size:13px}
@media(max-width:640px){header{gap:10px;flex-wrap:wrap;margin-bottom:20px}.brand-link{gap:9px}h1{font-size:22px}.badge{margin-left:auto}.language-switch{margin-left:auto}.report-insights{margin:18px 0}.insight-grid{gap:8px}.insight-item{padding:11px}.insight-item strong{font-size:13px}.report-cta-panel{align-items:stretch;flex-direction:column;padding:16px}.report-cta-button{width:100%}.report-summary-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.report-stat{padding:12px}.report-stat strong{font-size:20px}.exercise-list{grid-template-columns:1fr}.workout-row{grid-template-columns:72px minmax(0,1fr) 48px;gap:8px;padding:10px;font-size:11px}.share-panel{padding:14px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;transition:none!important}}
.install-prompt{position:fixed;z-index:80;right:16px;bottom:16px;width:min(390px,calc(100vw - 28px));padding:16px;background:#142233;border:1px solid rgba(103,157,232,.38);border-radius:16px;box-shadow:0 18px 48px rgba(0,0,0,.48);display:grid;grid-template-columns:42px 1fr;gap:12px}.install-prompt[hidden]{display:none}.install-prompt-icon{width:42px;height:42px;display:grid;place-items:center;border-radius:13px;background:#2168c4;color:white;font-size:20px}.install-prompt-copy strong{display:block;font-size:14px}.install-prompt-copy p{margin:4px 0;color:var(--muted);font-size:12px}.install-prompt-actions{grid-column:2;display:flex;gap:9px}.install-prompt-actions button{min-height:36px;padding:8px 13px;font-size:12px}
.footer-nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-items:stretch;gap:10px;padding:18px 0 16px;margin:0 0 14px;border-top:1px solid rgba(148,169,194,.16);border-bottom:1px solid rgba(148,169,194,.10)}
.footer-nav a{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:9px;min-width:0;min-height:82px;padding:4px 3px;color:#aab8c9;font-size:12px;font-weight:650;line-height:1.3;text-align:center;text-decoration:none;letter-spacing:0;transition:color .18s ease,transform .18s ease}
.footer-nav a:hover,.footer-nav a:focus-visible{color:#c8ddff}
.footer-nav a:hover .footer-nav-icon{background:rgba(49,135,246,.17);border-color:rgba(112,170,255,.35);transform:translateY(-2px)}
.footer-nav a:focus-visible{outline:2px solid #438cf0;outline-offset:3px;border-radius:10px}
.footer-nav-icon{display:grid;place-items:center;width:48px;height:48px;border:1px solid rgba(103,157,232,.10);border-radius:15px;color:#91bfff;background:linear-gradient(145deg,rgba(49,135,246,.13),rgba(24,57,94,.22));transition:background .18s ease,border-color .18s ease,transform .18s ease}
.footer-nav-icon svg{display:block;width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
footer>.small{text-align:center;margin:0;max-width:680px;margin-inline:auto;line-height:1.55}
@media(max-width:420px){.footer-nav{gap:4px;padding:14px 0 13px}.footer-nav a{font-size:11px;min-height:76px;gap:8px}.footer-nav-icon{width:43px;height:43px;border-radius:13px}.footer-nav-icon svg{width:21px;height:21px}}

@keyframes global-spin{to{transform:rotate(360deg)}}
#global-loading{position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;background:rgba(9,13,18,.78);backdrop-filter:blur(3px);padding:20px}
#global-loading[hidden]{display:none}
.global-loading-card{background:#142233;border:1px solid rgba(103,157,232,.38);border-radius:18px;padding:26px 28px;text-align:center;max-width:min(420px,92vw);box-shadow:0 18px 50px rgba(0,0,0,.45)}
.global-spinner{display:block;width:44px;height:44px;margin:0 auto 16px;border:4px solid rgba(255,255,255,.22);border-top-color:#fff;border-radius:50%;animation:global-spin .7s linear infinite}
#global-loading-text{font-weight:800;font-size:17px;margin:0}
#global-loading-sub{color:var(--muted);font-size:13px;margin:8px 0 0}
.global-loading-bar{height:10px;border:1px solid var(--line);border-radius:999px;overflow:hidden;background:rgba(255,255,255,.06);margin:16px 0 0}
#global-loading-fill{height:100%;width:0;background:var(--accent,#4c91ff);transition:width .35s ease}
`;
const page=(lang,inner)=>`<!doctype html><html lang='${lang==="pt"?"pt-BR":"en"}' style='background:#090d12;color-scheme:dark'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><meta name='theme-color' content='#090d12'><meta name='color-scheme' content='dark'><link rel='manifest' href='/manifest.webmanifest'><link rel='icon' href='/icon.svg' type='image/svg+xml'><link rel='apple-touch-icon' sizes='180x180' href='/apple-touch-icon.png'><meta name='apple-mobile-web-app-capable' content='yes'><meta name='apple-mobile-web-app-title' content='CoachLink'><meta name='apple-mobile-web-app-status-bar-style' content='black-translucent'><meta name='mobile-web-app-capable' content='yes'><meta name='application-name' content='CoachLink'><meta name='description' content='${lang==="pt"?"Conecte os treinos do seu coach ao Hevy. Importe fichas, revise exercícios e acompanhe sua evolução com relatórios e stickers.":"Bring your coach’s workouts into Hevy. Import training plans, match exercises, and track progress with reports and workout stickers."}'><meta property='og:type' content='website'><meta property='og:site_name' content='CoachLink for Hevy'><meta property='og:title' content='${lang==="pt"?"CoachLink — treinos do seu coach no Hevy":"CoachLink — your coach’s workouts in Hevy"}'><meta property='og:description' content='${lang==="pt"?"Importe treinos, revise exercícios e compartilhe sua evolução.":"Import workouts, match exercises, and share your progress."}'><meta name='twitter:card' content='summary'><meta name='twitter:title' content='${lang==="pt"?"CoachLink — treinos do seu coach no Hevy":"CoachLink — your coach’s workouts in Hevy"}'><meta name='twitter:description' content='${lang==="pt"?"Importe treinos, revise exercícios e compartilhe sua evolução.":"Import workouts, match exercises, and share your progress."}'><title>${lang==="pt"?"CoachLink — treinos do seu coach no Hevy":"CoachLink — your coach’s workouts in Hevy"}</title><style>${CSS}</style></head><body><div class='wrap'><header><a class="brand-link" href="/" aria-label="CoachLink — home"><img class='brand-icon' src='/icon.svg' alt='' aria-hidden='true'><h1>CoachLink <span class='for-hevy'>for Hevy</span></h1></a><span class='badge'>${esc(t(lang,"badge"))}</span><nav class="language-switch" aria-label="Language"><a href="/language?lang=en">EN</a><span aria-hidden="true">·</span><a href="/language?lang=pt">PT-BR</a></nav></header><main>${inner}</main><footer><nav class="footer-nav" aria-label="${lang==='pt'?'Navegação principal':'Main navigation'}"><a href="/" aria-label="${lang==='pt'?'Importar treino':'Import workout'}"><span class="footer-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span><span>${lang==='pt'?'Importar':'Import'}</span></a><a href="/report" aria-label="${lang==='pt'?'Relatório de treino':'Workout report'}"><span class="footer-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M8 15V9m4 6V5m4 10v-4"/></svg></span><span>${lang==='pt'?'Relatório':'Report'}</span></a><a href="/sticker" aria-label="Sticker"><span class="footer-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 3.5h9l5 5V20H5z"/><path d="M14 3.5V9h5M8 13h8M8 16h5"/></svg></span><span>Sticker</span></a><a href="/privacy" aria-label="${lang==='pt'?'Privacidade':'Privacy'}"><span class="footer-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 19 6v5c0 4.7-2.8 8-7 10-4.2-2-7-5.3-7-10V6z"/><path d="m9 12 2 2 4-4"/></svg></span><span>${lang==='pt'?'Privacidade':'Privacy'}</span></a></nav><p class='small'>${esc(t(lang,"footer"))}</p></footer></div><aside class='install-prompt' id='install-prompt' role='dialog' hidden><span class='install-prompt-icon'>↗</span><div class='install-prompt-copy'><strong>${lang==='pt'?'Leve o CoachLink com você':'Take CoachLink with you'}</strong><p id='install-description'>${lang==='pt'?'Instale no celular para acessar seus treinos como um aplicativo.':'Install on your phone for app-like access to your training.'}</p></div><div class='install-prompt-actions'><button type='button' id='install-action'>${lang==='pt'?'Instalar':'Install'}</button><button type='button' class='secondary' id='install-dismiss'>${lang==='pt'?'Agora não':'Not now'}</button></div></aside><script>document.querySelectorAll('.language-switch a').forEach(a=>{a.href+='&return='+encodeURIComponent(location.pathname+location.search)});(()=>{const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;if(!standalone||location.pathname==='/auth/pwa')return;document.querySelectorAll("a[href^='/auth/login']").forEach(a=>{const u=new URL(a.getAttribute('href'),location.origin);if(u.searchParams.get('pwa')==='1')return;const next=u.searchParams.get('next')||location.pathname;a.href='/auth/pwa?next='+encodeURIComponent(next);});})();</script><script>(()=>{const p=document.getElementById('install-prompt');if(!p)return;const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;const key='coachlink-install-dismissed-v1';let deferred=null;const show=()=>{try{if(!standalone&&!localStorage.getItem(key))p.hidden=false}catch{}};const hide=()=>{p.hidden=true;try{localStorage.setItem(key,'1')}catch{}};const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!standalone;const action=document.getElementById('install-action');if(ios){document.getElementById('install-description').textContent='${lang==='pt'?'No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.':'In Safari, tap Share, then Add to Home Screen.'}';action.textContent='${lang==='pt'?'Entendi':'Got it'}';action.addEventListener('click',hide);setTimeout(show,1400)}else{addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;action.addEventListener('click',async()=>{if(!deferred)return;deferred.prompt();await deferred.userChoice;deferred=null;hide()},{once:true});show()})}document.getElementById('install-dismiss').addEventListener('click',hide);addEventListener('appinstalled',()=>p.hidden=true);if('serviceWorker'in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}),{once:true})})();</script><div id='global-loading' hidden role='alertdialog' aria-live='assertive' aria-busy='true'><div class='global-loading-card'><span class='global-spinner' aria-hidden='true'></span><p id='global-loading-text'></p><p id='global-loading-sub'>${lang==='pt'?'Não feche esta tela.':'Do not close this screen.'}</p><div class='global-loading-bar' role='progressbar' aria-valuemin='0' aria-valuemax='100' aria-valuenow='0' id='global-loading-bar'><div id='global-loading-fill'></div></div></div></div><script>(()=>{const ov=document.getElementById('global-loading'),tx=document.getElementById('global-loading-text');const fallback='${lang==='pt'?'Cadastrando…':'Working…'}';window.__coachlinkLoading={show(label){tx.textContent=label||fallback;ov.hidden=false;},hide(){ov.hidden=true;},set(label,pct){tx.textContent=label;ov.hidden=false;if(pct!=null){document.getElementById('global-loading-fill').style.width=Math.max(0,Math.min(100,pct))+'%';document.getElementById('global-loading-bar').setAttribute('aria-valuenow',String(Math.round(pct)));}}};
// Every form path shows loading immediately on submit — JS import, no-JS
// fallback and the resume/continue form alike (28/12: the continue form
// had no feedback at all, just a dark screen while it worked).
document.addEventListener('submit',ev=>{const form=ev.target;if(!(form instanceof HTMLFormElement))return;window.__coachlinkLoading.show(form.dataset.loading||fallback);const btns=form.querySelectorAll('button[type=submit],button:not([type])');setTimeout(()=>btns.forEach(b=>{b.disabled=true;b.setAttribute('aria-busy','true');}),0);});})();</script></body></html>`;
const WEBHOOK_SEEN=new Set(); // best-effort idempotency per isolate; persist in KV later

export default {
  async fetch(request,env){
    const c=cfg(env), url=new URL(request.url);
    const cookie=(request.headers.get("Cookie")||"").split(";").map(s=>s.trim())
      .find(s=>s.startsWith("cl_sid="))?.slice(7);
    let session=(cookie&&c.sessionSecret&&await openSession(c.sessionSecret,cookie))||{lang:"en"};
    const q=url.searchParams;
    if(["pt","en"].includes(q.get("lang"))) session.lang=q.get("lang");
    const lang=session.lang||"en";
    session.csrf??=b64u(crypto.getRandomValues(new Uint8Array(16)).buffer);
    const csrfField=`<input type='hidden' name='csrf' value='${session.csrf}'>`;
    const respond=async(body,status=200,ctype="text/html; charset=utf-8",extra={})=>{
      const headers={
        "Content-Type":ctype,
        "X-Content-Type-Options":"nosniff",
        "Referrer-Policy":"strict-origin-when-cross-origin",
        "X-Frame-Options":"DENY",
        "Permissions-Policy":"camera=(), microphone=(), geolocation=()",
        "Cross-Origin-Opener-Policy":"same-origin",
        "Content-Security-Policy":"default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; form-action 'self'",
        ...extra
      };
      if(c.sessionSecret) headers["Set-Cookie"]=
        `cl_sid=${await sealSession(c.sessionSecret,session)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`;
      return new Response(body,{status,headers});
    };
    const redirect=loc=>respond(null,302,"text/plain",{Location:loc});
    const json=(obj,status=200)=>respond(JSON.stringify(obj),status,"application/json");

    if(url.pathname==="/language"&&request.method==="GET"){
      if(["pt","en"].includes(q.get("lang"))) session.lang=q.get("lang");
      const back=q.get("return")||"/";
      return redirect(back.startsWith("/")&&!back.startsWith("//")?back:"/");
    }

    try{
      if(request.method==="HEAD"&&(url.pathname==="/"||url.pathname==="/healthz")) return respond(null,200,"text/plain");
      if(url.pathname==="/healthz"&&request.method==="GET")
        return json({ok:true,mock_mode:c.mockMode,oauth_ready:Boolean(c.clientId&&c.clientSecret)});
      if(url.pathname==="/privacy"&&request.method==="GET") return respond(page(lang,renderPrivacyPage(lang,esc)));
      if(url.pathname==="/manifest.webmanifest"&&request.method==="GET") return respond(JSON.stringify({id:"/",name:"CoachLink for Hevy",short_name:"CoachLink",description:lang==="pt"?"Conecte os treinos do seu coach ao Hevy. Importe fichas, revise exercícios e acompanhe sua evolução com relatórios e stickers.":"Bring your coach’s workouts into Hevy. Import training plans, match exercises, and track progress with reports and workout stickers.",lang:lang==="pt"?"pt-BR":"en",dir:"ltr",start_url:"/",scope:"/",display:"standalone",orientation:"portrait",background_color:"#090d12",theme_color:"#090d12",categories:["fitness","health","productivity"],icons:[{src:"/icon.svg",sizes:"any",type:"image/svg+xml",purpose:"any"},{src:"/apple-touch-icon.png",sizes:"180x180",type:"image/png",purpose:"any"}]}),200,"application/manifest+json; charset=utf-8");
      if(url.pathname==="/apple-touch-icon.png"&&request.method==="GET") return respond(Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAALQAAAC0CAYAAAA9zQYyAAAOxElEQVR42u2daXAbZx3Gn12tHMmyZMdubDduLccynUKbA+IyIeYYQg6GGUqtpGlnWjoDPTk+Qdpa0GGAYSIbQmEGhjRtBwYmhbaJpXCnSVoGqBNokyZ12nLEsS0naSI7vi1b1rHLB1nGuWpL2pW0q+f3JTMZS7ta/fz4v//3ffcVrPZyBYQYBJGXgFBoQig0IRSaEApNKDQhFJoQCk0IhSaEQhMKTQiFJoRCE0KhCZkHSe8foPqe3/FbVJkLz92u23MX9DYfmgJTcN0LTYkpt+6FpsSU2xBCU2SKnQkiZSZG+t7yIqEpMtPaMAlNmZnWhkhoisy0NkxCU2amtWGEpsyU2jBCU2ZKbRihKTOlNozQlJlkywORMhMjSS1SZmIkqTnBnxgKUY+/hYQpnVWhKTPJlScsOQhLDqYzyVdfRMpMjCQ1Sw7CkoPpTPI1pZnQhAlNiKGFZrlB8sUjiZdRG3Zva0r5Nffu6OCFo9D6lHeh70PJUyPjRbKFWm6oJbHWCW4SBcRlfW3nnsniWia0DkS+/NipiJ2UWRQAnXlNoY0o8Xznc7ncDquEJ+504rX/juOBjdfjyL/H8J0XewpCZpYcOpT5vUqRdcsXo6W5Dg3XF2NyOo7iRSYAQHAkjD8eu4jv7Q0YvuTISGgjy6wHkeey1CGjbkmiCxsKxyDLCkRRAACYzRKKTMDdO07itdNjhpaaJYfORbYVKagpk3Gd3YRQODb7/0mZASAajaHIJMHjdmLzjpOGLj84UqhjmSvtMlbcKFwh89UIhWNYWe9AS3Odob9DCq1TmS1moKFSxHRUmVfmuVI/sKEGm1aVs8tBkdO/WdPiPEotMuIQEY3FIApCSq/1uJ04enocg+NRCk2Z1RF4vte+17mVWhW4KkWEwvGUZQ6FY6hdUgyP24ltv+yi0JRZPYkX+r6Xn+volIALIzFcVyZheoHlxuVSu9dU4WjXOJ7vCFJoypzdORbJY+3e1gQoCiRJQHWZhOl4+u8ZVYAWtxNHu8fQdX6KN4WFKvO9OzpyNmHo3h0duPeHhxGLAz0DMmbGTdIiMh2Do9gMT7OTCV2IMufTrLfkuRzxrkFVmbTgLsfVSo9PLq/Alz59A3buP8uEpsy55b6fdGJiKoqiovRzaSoi49HPOfHhBgeFNjq5LC8Wwql3J+H1BWDO4FuUZRkA4HHXQRQotGHTWS8T63/zahD+f/TDZkk/pUPhGFYus8PjdlJoypx7vL4AzlyczFjq+9ffgE2rKig0Zc4tF8cj8LarMzXU43aiwmGm0EapmfXK/hND+Nvbwxm9R2IU0arrVp5hhU41nfUsc4VdQtvnG/DxWxZDEISMpXavqcLdH63S5bXgfGidy7xpVQUeb65FXWVx2v3oy4nKQEtzYgJT1/lJJrQea2fd/WkVEq22nQ/frKrMABCJJEcRa1lyMJ2157YGB/Y+uhwPbqhBKBxTVea5pUdyFJElh07SWY8yP7KpBo/dUTcrnZYkRxHf6BrDP7v0sRaRXQ6d4KouxrNfuRmP3VGHqYisuczA/0cRH3c7YdLJMKKhhDZqOt/VVIn2bbdg3a0VMyu65awdOxSOYdUyB1p00spjlyOPKS8xJ1Zqf6QKMQVZSeVrSX3/+hoc6x7H/uODFJrpnDobV5ajZbMTdUuKcyby5Xiaa3G0awwX83gtImvoPEMQgG9srsNTj7xfdZkzeWhjKBzDjTNrEVlD5xH5nM63NTjQvm05HlivfjvOZpEgzPybLuOTUTSvqcJql51C50u5ka88srEGL3x9OVbVO1QVWRRNsFkk/OnYAL71Qs/M/4lpvpeAnv5JHDs9zhqa6Xx1XFVWeNxOrFtRgamIrGoHI5nGrf4ePH3gXQDA0vJFePRzToTC6R1nWWWi7PD6AhSaXMpdTVXwNNfCYStS/cbPZpFwrHsMrb7eSxJ15/6zaKwvwSeXV6R0TFlWYLWa8fd3hvHb1y8yoVlu/J/yEgked50m7bhkKj994Axa/X1X/Rmvvw+rXQ5YLWZEIgs7tigKkATg8H9G8M6ZEIVmuZFg48pytLidqk8oSsrcE0ysMzzUOXTNn+s6P4lWfwDb72lAZCGSSBIWScCfjw9g//HhvP6eWXJkCUEAPM11eGBDDQB1U3nRIgmSAOztuADvvj4MT8zfJ37+1SAaXXa411S957nYLBLiAL63pxs/f+V83l9nCp0FbnMlFqCuqi/VJJVHJyLw+gN48XB/Sq/1+gNodDlQu8SK0VAEkkm84r3/8d8RtLYH0Nk3oYtrTaE15pGNNXhs5pnM6rbjRFiLRLzSOQivL4DTwdQf5zU4FsWP/3AGT37hpkvq7yQ//dMZPPn7Pl1db10Lnc83hPXVxfA01+JTGrbj2vw92DXTjkuXfa8NYN9rA9i0qhw7H34/tu/twZqbHHi+I4hDncO6c6IgEjrbN4RbmyrhaXaiVKN23PHTo/D6+3BUxf1SXjoxhI89cRTnBqfxi7+c193ehiw5NGBxSeLhh1vWateOe+bgWc0GNc4NTgMAZEW/m7BQaJXYsKIcLZvrsKzSqk07rn8Sre29OJiFMkDHPlNoNWhxO/HQhhtUv/GbbccdCcLbHsBwKMqLTaG1o9Flh8ddhw+qPKEomcqjoQi8vtTbcRSapMzDG2vwuMbtuO3+ALovTPFiU2jtqK+24hvN2s6Oa/P3YteBc7zYFFpbtq6thMetYTuuewxeXy+O5vF8YwptABbbzPBsdmKLlrPjDp5Fqy/Ai02htWXDisUz7TiNZsf1T82044Z4sSm0tnjcTjyoZTvucBBef2BBs+OIwYW2W0ywmhVEZQFLHXH0DZtUe+9GlwOe5lp80FWqXTvOH8CLHWzHUWgAn7ilDE9sWQZXtYBwVIHFbIKAOKbjAi6MZbbu9+GNS/F48zLVUznZjnu5cxBefx+6L0zSPgoNfO2ztfjqZ24EAIxPRWESRYTCCsqKAZvFBEC+Qurd25rmnaCUjcWq3/f34im24yg0AKyoLUHLZifW3FQ2m5yiIECZmXigKAomp+OoX2LCxLSCiemFP1xw69qZ2XEl2rTjTnSPwusL4HW24yg0AHxx3fXw3FkP03uUAcIcuWtK4zg1IGG+GZCLS8zw3FGLLU3VmrXjnj14Dl5/r64n/FBoNWpOAZAVoO3zLty5thrTMSAcm1+4UDiGCruEUETG2ZFr19PrV5TD43ZiWZU27bje/km0+gI48CbbcRQamE3XihIzxkIRCIIAcYHPKA6FY6itkDAxLWNk6kqpW5pr8dDGG1W/8Uu249qPBOH19WJoIkbDKHQinSWTiJ89dBPWpfhAlLncUBpHKCIgGhewe1sTfuTvRIu7Dqs1mh03ForA6+/DCx1BmkWhL03nSEzGr/8exLrl6e1sGgrH4LCZsTQSR2DIhCq7jD3bVqieymosViUFclMYmo4DAGJx+Yol9guVumaxBIuUqKunIgpkOa76jR/bcRR6YSc3UzMvKjIjHk9PxFA4hkWSolE7bgxefwCv62RDnUIgrx+n2/HvUbT5emAxZ7ZhTaa7q14uss0i4dlD57B5x0nKzIROjV0H38WHXA5sWFmR860ZbBYJvQOTaG1nO45CZ0CbP4BGlx32kiJM50DqS9txAQxxdhxLjkzoDk7B6w/k5LfPZpEwORmBZ/cpPPqrLsrMhFaHvYf70Vhvx9am6qyUHrPtuLcG4W3vw2nOjqPQauP1B9DY4EB9lbZbnc224/b14qmX2I5jyaERo6EYvO3arruzWSSc6BnDXT88SZkptPa8fHIIuw6cyWh7smuJbLNIeObgOWz5AdtxLDmySJu/D6tdpWh0qTMnIzk7rs3fh5dODNIKJnT2afX1AgBMpvTXEiqKAkVRcOjNi1j/7eOUmULnjje6x9Hq681oFFEQBJRYzVjuLIPMCfgUOtc8ffAcDr15MaN6OhSOoapMwqHvfoQ2UOjck3iuRQSWDKROrEUU8dtvrqURFDq39ATDaPUFkMlTOZJrEZeWxvGcAfYNp9A6Z8+Rfuw5HMy49KiwS6gpk3W5Oy2QeFzD7gL/hRSN8kG2t/eiOxjKWOraChFlVkV3Ysw930KW2jBCj07GVNtMp6Y0BrNJ0UXiXescC1Vq0Ugf5uXOYew6cDbjlC61mVFXHs97OeY7r0KUWrDay9PuwFbf87u8/FAvfv1WNDak96BFRVEgCAKGQgLOjJigAJjb6c72nodqiJoP55wqF567nQmdpNWfKD3SGUUUBAE2i4QSiwJAgZBHN17pHruQktqQQr/RPY7W9vTWIiZbeFAEFJmEvOgoqHGsQpHasA88f/rQu2hssGP9yutSKz2ERB39r6CUsihq/mlXW0A9lh0U+jK8vj6sdjngKClCeAFSm0wmWMwCBsdjMIlAXM5MwlQk0jJBC0Vmwwvd0z+FVl8Abfe9b96ftVkkKABOBWUMTKhzWXL9Z76QRDZ0DT2XPUf6sefVC7BZrv14XZtFwtFTo+g8o2BgwhiXpBBlLgihAcC7L4CxySjs1sSqFFE0IRqTZ1ep7Nx/FluffAvN2w9TZpYc+c9IKIb7fvIOrrOb8cyXPwBrkYDeYATF1iJ8edc7eOXk8BUy6LErUMgiz97TZzKwAuTv4MpVmhdQkNhwaHA8irf6QrAtEhGalvO6Di5EkdMdVCmYkgMzMgPAX98ewVt9IZhEYV6Z9SALU7kAS46rEU9hzdVcafIhsSkxhVZdplyITZGzUEPrqY7WCg6K5Ef9zITWULp0JGcCs+TgzRq5BFW6HJn+mSBELY9EXkbChCbE6EKz7CD54A8TmjChmdIkX70R8/nkCGVmyUFYcjCliRHSWdOEptQkF36w5CAsOZjSJF+9EPV88oQy56TkoNQkWx6IRvowpLBlzvpNIaWmzIYSmlJTZsMJTakps5aoskg2Ewp9gS1FNkBCM60ps2ETmmlNkQ2V0ExrymzYhGZaU2TDCk25KbFhhabclNiwQlNwCmxooQmZCyf4EwpNCIUmhEITQqEJhSaEQhNCoQmh0IRQaEKhCaHQhFBoQjThf3fCWUqOrgE+AAAAAElFTkSuQmCC"),c=>c.charCodeAt(0)),200,"image/png");
      if(url.pathname==="/icon.svg"&&request.method==="GET") return respond("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'><defs><linearGradient id='bg' x1='0' y1='0' x2='1' y2='1'><stop stop-color='#2168c4'/><stop offset='1' stop-color='#123b73'/></linearGradient></defs><rect width='512' height='512' rx='116' fill='#090d12'/><rect x='42' y='42' width='428' height='428' rx='112' fill='url(#bg)'/><path d='M337 137a145 145 0 1 0 40 174' fill='none' stroke='#c5dcff' stroke-width='30' stroke-linecap='round'/><g transform='rotate(-35 256 256)' fill='#f4f7fb'><rect x='150' y='239' width='212' height='34' rx='17'/><rect x='137' y='205' width='28' height='102' rx='9'/><rect x='347' y='205' width='28' height='102' rx='9'/></g></svg>",200,"image/svg+xml; charset=utf-8");
      if(url.pathname==="/sw.js"&&request.method==="GET") return respond("self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));",200,"application/javascript; charset=utf-8",{"Cache-Control":"no-cache","Service-Worker-Allowed":"/"});


      if(url.pathname==="/auth/pwa"&&request.method==="GET"){
        const nextParam=q.get("next");
        const next=nextParam&&nextParam.startsWith("/")&&!nextParam.startsWith("//")?nextParam:"/";
        const pt=lang==="pt";
        return respond(page(lang,`<section class='card'><h2>${pt?"Conectar no app instalado":"Connect in the installed app"}</h2>
        <p>${pt?"No iPhone, o app instalado e o Safari não compartilham a sessão: ao conectar, o login abre no Safari e o app continua desconectado. Por isso a conexão aqui tem um passo a mais — leva menos de um minuto:":"On iPhone, the installed app and Safari don't share a session: connecting opens login in Safari and the app stays disconnected. So connecting here has one extra step — it takes under a minute:"}</p>
        <ol>
        <li>${pt?"Toque em <strong>Conectar com o Hevy</strong> abaixo e conclua o login no Safari.":"Tap <strong>Connect with Hevy</strong> below and finish login in Safari."}</li>
        <li>${pt?"Na tela final do Safari, toque em <strong>Copiar código</strong>.":"On Safari's final screen, tap <strong>Copy code</strong>."}</li>
        <li>${pt?"Volte pra este app, cole o código aqui embaixo e toque em <strong>Ativar neste app</strong>.":"Come back to this app, paste the code below and tap <strong>Activate in this app</strong>."}</li>
        </ol>
        <p><a class='btn' href='/auth/login?pwa=1&next=${encodeURIComponent(next)}'>${esc(t(lang,"connect"))}</a></p>
        <form method='post' action='/auth/transfer'>${csrfField}<input type='hidden' name='next' value='${esc(next)}'>
        <label>${pt?"Código copiado do Safari":"Code copied from Safari"}<textarea name='code' rows='4' style='min-height:96px;font-family:ui-monospace,Menlo,monospace;font-size:12px' required autocomplete='off' autocapitalize='off' spellcheck='false' placeholder='${pt?"Cole o código aqui":"Paste the code here"}'></textarea></label>
        <p class='small'>${pt?"O código vale por 10 minutos e só pode ser usado uma vez. Não compartilhe: ele ativa sua sessão neste aparelho.":"The code is valid for 10 minutes and can be used once. Don't share it: it activates your session on this device."}</p>
        <button type='submit'>${pt?"Ativar neste app":"Activate in this app"}</button></form></section>`));
      }
      if(url.pathname==="/auth/transfer"&&request.method==="POST"){
        const form=await request.formData();
        if(form.get("csrf")!==session.csrf) return respond(page(lang,`<p class='warn'>${esc(t(lang,"csrf_error"))}</p>`),403);
        const data=await redeemTransferCode(c.sessionSecret,form.get("code"));
        if(!data){
          const pt=lang==="pt";
          return respond(page(lang,`<p class='warn'>${pt?"Código inválido, expirado ou já usado. Conecte de novo pelo Safari e copie um código novo.":"Invalid, expired or already-used code. Connect again via Safari and copy a fresh code."}</p><p><a class='btn' href='/auth/pwa'>${pt?"Tentar de novo":"Try again"}</a></p>`),400);
        }
        session.tokens=data.tokens;
        if(["pt","en"].includes(data.lang)) session.lang=data.lang;
        const next=String(form.get("next")||"/");
        return redirect(next.startsWith("/")&&!next.startsWith("//")?next:"/");
      }
      if(url.pathname==="/auth/login"&&request.method==="GET"){
        const nextParam=q.get("next");
        if(nextParam&&nextParam.startsWith("/")&&!nextParam.startsWith("//")) session.afterAuth=nextParam;
        session.oauth_state=c.sessionSecret
          ? await makeOAuthState(c.sessionSecret,session.afterAuth||"/",lang,Date.now(),{pwa:q.get("pwa")==="1"})
          : b64u(crypto.getRandomValues(new Uint8Array(16)).buffer);
        const extra=q.get("extra")==="modify-exercise"&&!c.scopes.includes("modify-exercise")
          ?" modify-exercise":"";
        const p=new URLSearchParams({client_id:c.clientId,redirect_uri:c.redirectUri,
          response_type:"code",scope:c.scopes+extra,state:session.oauth_state});
        return redirect(`${c.authorizeUrl}?${p}`);
      }
      if(url.pathname==="/oauth/callback"&&request.method==="GET"){
        const signed=c.sessionSecret?await verifyOAuthState(c.sessionSecret,q.get("state")):null;
        const legacyOk=Boolean(session.oauth_state)&&q.get("state")===session.oauth_state;
        if(!q.get("code")||(!signed&&!legacyOk)){
          const errLang=(c.sessionSecret&&await peekOAuthStateLang(c.sessionSecret,q.get("state")))||lang;
          const hint=errLang==="pt"
            ?"Isso acontece quando o login começa num navegador e termina em outro (ex.: navegador do app → Safari), quando o link expira ou quando outra aba reinicia o login. Abra o CoachLink no navegador que você vai usar, toque em conectar e conclua sem trocar de navegador."
            :"This happens when login starts in one browser and finishes in another (e.g. in-app browser → Safari), when the link expires, or when another tab restarts login. Open CoachLink in the browser you will use, tap connect, and finish without switching browsers.";
          return respond(page(errLang,`<p class='warn'>${esc(t(errLang,"oauth_error"))}</p><p>${esc(hint)}</p><p><a class='btn' href='/auth/login?next=${encodeURIComponent(session.afterAuth||"/sticker")}'>${esc(t(errLang,"reconnect"))}</a></p>`),400);
        }
        if(signed?.next) session.afterAuth=signed.next;
        if(signed?.lang&&["pt","en"].includes(signed.lang)) session.lang=signed.lang;
        session.tokens=await tokenRequest(c,{grant_type:"authorization_code",
          code:q.get("code"),redirect_uri:c.redirectUri});
        delete session.oauth_state;
        const next=session.afterAuth||"/";
        delete session.afterAuth;
        const safeNext=next.startsWith("/")&&!next.startsWith("//")?next:"/";
        if(signed?.pwa&&c.sessionSecret){
          // Login started in the installed app but completed here (Safari):
          // this browser got the session cookie, the PWA did not. Hand over
          // a single-use transfer code to paste back into the app.
          const cbLang=["pt","en"].includes(signed?.lang)?signed.lang:lang;
          const pt=cbLang==="pt";
          const code=await makeTransferCode(c.sessionSecret,session.tokens,cbLang);
          return respond(page(cbLang,`<section class='card'><h2>${pt?"Conectado! Falta ativar no app":"Connected! One step left in the app"}</h2>
          <p>${pt?"Você conectou no Safari, mas o app instalado não compartilha esta sessão. Copie o código abaixo, volte ao CoachLink na tela inicial, toque em <strong>Conectar</strong> e cole o código para ativar.":"You connected in Safari, but the installed app doesn't share this session. Copy the code below, go back to CoachLink on your home screen, tap <strong>Connect</strong> and paste the code to activate."}</p>
          <label>${pt?"Código de ativação (vale 10 minutos, uso único)":"Activation code (valid 10 minutes, single use)"}<textarea id='transfer-code' rows='4' readonly style='min-height:96px;font-family:ui-monospace,Menlo,monospace;font-size:12px'>${esc(code)}</textarea></label>
          <p><button type='button' id='copy-transfer'>${pt?"Copiar código":"Copy code"}</button></p>
          <p class='small' id='copy-status'>${pt?"Não compartilhe este código: ele ativa sua sessão em outro aparelho.":"Don't share this code: it activates your session on another device."}</p>
          <p><a href='${esc(safeNext)}'>${pt?"Continuar aqui no Safari":"Continue here in Safari"}</a></p></section>
          <script>(()=>{const b=document.getElementById('copy-transfer'),ta=document.getElementById('transfer-code'),st=document.getElementById('copy-status');b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(ta.value);st.textContent='${pt?"Código copiado. Agora volte ao app instalado e cole lá.":"Code copied. Now go back to the installed app and paste it there."}';}catch{ta.focus();ta.select();st.textContent='${pt?"Selecione o código e copie manualmente.":"Select the code and copy it manually."}';}});})();</script>`));
        }
        return redirect(safeNext);
      }
      if(url.pathname==="/auth/logout"&&request.method==="POST"){
        const form=await request.formData();
        if(form.get("csrf")!==session.csrf) return respond(page(lang,`<p class='warn'>${esc(t(lang,"csrf_error"))}</p>`),403);
        delete session.tokens; return redirect("/");
      }

      if(url.pathname==="/hevy-webhook"&&request.method==="POST"){
        const rawBytes=await readBodyLimited(request,64*1024);
        if(rawBytes===null) return json({ok:false,error:"payload_too_large"},413);
        const raw=dec.decode(rawBytes);
        if(!c.clientSecret) return json({ok:false,error:"webhook_not_configured"},503);
        const signature=request.headers.get("Hevy-Signature")||"";
        const received=signature.replace(/^sha256=/,"").toLowerCase();
        const key=await crypto.subtle.importKey("raw",enc.encode(c.clientSecret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
        const mac=await crypto.subtle.sign("HMAC",key,enc.encode(raw));
        const expected=[...new Uint8Array(mac)].map(b=>b.toString(16).padStart(2,"0")).join("");
        let mismatch=received.length^expected.length;
        for(let i=0;i<Math.max(received.length,expected.length);i++) mismatch|=(received.charCodeAt(i)||0)^(expected.charCodeAt(i)||0);
        if(mismatch!==0) return json({ok:false,error:"invalid_signature"},401);
        let event; try{event=JSON.parse(raw);}catch{return json({ok:false,error:"invalid_json"},400);}
        const wid=String(event.workoutId||""); const uid=String(event.userId||"");
        if(event.type!=="workout.created"||!wid||!uid) return json({ok:false,error:"invalid_event"},400);
        const duplicate=WEBHOOK_SEEN.has(wid); WEBHOOK_SEEN.add(wid);
        // Acknowledgement only; processing needs a persistent userId -> OAuth token store.
        return json({ok:true,duplicate,workout_id:wid,user_id:uid});
      }

      if(url.pathname==="/sticker"&&request.method==="GET"){
        if(!session.tokens){ session.afterAuth="/sticker"; return redirect("/auth/login"); }
        session.tokens=await ensureFresh(c,session.tokens);
        const result=await hevyRequest(`${c.apiBase}/v1/workouts?page=1&pageSize=10`,{headers:{Authorization:`Bearer ${session.tokens.access_token}`,"X-CoachLink-Refresh":q.get("refresh")==="1"?"1":"0"}});
        const workouts=(result.workouts||[]).slice().sort((a,b)=>(Date.parse(b.start_time)||0)-(Date.parse(a.start_time)||0));
        let workout=workouts[0]||null;
        // Counters are optional enrichment: never block sticker generation if Hevy rejects either read.
        const authHeaders={Authorization:`Bearer ${session.tokens.access_token}`};
        let lifetimeWorkoutCount=null, weeklyWorkoutCount=null;
        try{
          const countResult=await hevyRequest(`${c.apiBase}/v1/workouts/count`,{headers:authHeaders});
          const count=Number(countResult?.workout_count);
          if(Number.isInteger(count)&&count>=0) lifetimeWorkoutCount=count;
        }catch{/* counter is intentionally omitted when unavailable */}
        try{
          const timezone=request.cf?.timezone||"UTC";
          const now=new Date();
          const dateParts=new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(now);
          const part=type=>dateParts.find(item=>item.type===type)?.value;
          const year=Number(part("year")), month=Number(part("month")), day=Number(part("day"));
          const localDate=new Date(Date.UTC(year,month-1,day));
          const weekday=localDate.getUTCDay();
          localDate.setUTCDate(localDate.getUTCDate()-(weekday===0?6:weekday-1));
          const timezoneOffset=Date.UTC(year,month-1,day,Number(part("hour")),Number(part("minute")),Number(part("second")))-Math.floor(now.getTime()/1000)*1000;
          const weekStart=localDate.getTime()-timezoneOffset;
          const seen=new Set(); let pageNo=1,pageCount=1,count=0;
          while(pageNo<=pageCount&&pageNo<=6){
            const pageResult=pageNo===1?result:await hevyRequest(`${c.apiBase}/v1/workouts?page=${pageNo}&pageSize=10`,{headers:authHeaders});
            const batch=pageResult.workouts||[]; pageCount=Number(pageResult.page_count)||pageNo;
            for(const item of batch){
              if(!item?.id||seen.has(String(item.id))) continue;
              seen.add(String(item.id));
              const timestamp=Date.parse(item.start_time);
              if(Number.isFinite(timestamp)&&timestamp>=weekStart&&timestamp<weekStart+7*86400000) count++;
            }
            const oldest=batch.reduce((min,item)=>Math.min(min,Date.parse(item.start_time)||Infinity),Infinity);
            // Weekly counter only needs this week: 6 pages = 60 workouts is
            // far beyond any real week, and paging deeper on a huge account
            // burns Worker subrequests for an optional counter (28/12).
            if(!batch.length||oldest<weekStart) break;
            pageNo++;
          }
          weeklyWorkoutCount=count;
        }catch{/* weekly counter is intentionally omitted when history is unavailable */}
        const summaryFields=["exercise_count","set_count","rep_count","volume_kg"];
        const hasSummary=workout?.summary && summaryFields.every(key=>workout.summary[key]!==undefined && workout.summary[key]!==null && Number.isFinite(Number(workout.summary[key])));
        if(workout && ((!Array.isArray(workout.exercises)||!workout.exercises.length)||!hasSummary) && workout.id){
          try{
            const detail=await hevyRequest(`${c.apiBase}/v1/workouts/${encodeURIComponent(workout.id)}`,{headers:{Authorization:`Bearer ${session.tokens.access_token}`,"X-CoachLink-Refresh":q.get("refresh")==="1"?"1":"0"}});
            const detailWorkout=detail.workout||detail;
            workout={
              ...workout,
              ...detailWorkout,
              summary:detailWorkout?.summary?{...(workout.summary||{}),...detailWorkout.summary}:workout.summary,
              exercises:Array.isArray(detailWorkout?.exercises)&&detailWorkout.exercises.length?detailWorkout.exercises:workout.exercises
            };
          }catch{/* list response remains usable when workout detail is unavailable */}
        }
        if(!workout) return respond(page(lang,`<section class="hero"><h2>${lang==="pt"?"Nenhum treino encontrado":"No workouts found"}</h2><p>${lang==="pt"?"Registre um treino no Hevy para criar seu sticker.":"Log a workout in Hevy to create your sticker."}</p><a class="btn secondary" href="/">${esc(t(lang,"home"))}</a></section>`));
        return respond(page(lang,renderWorkoutStickerPage({...workout,stickerCounters:{weekly:weeklyWorkoutCount,lifetime:lifetimeWorkoutCount}},lang,esc)));
      }
      if(url.pathname==="/report"&&request.method==="GET"){
        const days=[7,15,30].includes(Number(q.get("days"))) ? Number(q.get("days")) : 7;
        if(!session.tokens){ session.afterAuth="/report?days="+days; return redirect("/auth/login"); }
        session.tokens=await ensureFresh(c,session.tokens);
        const cutoff=Date.now()-2*days*86400000, workouts=[]; let pageNo=1, pageCount=1;
        while(pageNo<=pageCount && pageNo<=30){
          const result=await hevyRequest(`${c.apiBase}/v1/workouts?page=${pageNo}&pageSize=10`,{headers:{Authorization:`Bearer ${session.tokens.access_token}`,"X-CoachLink-Refresh":q.get("refresh")==="1"?"1":"0"}});
          const batch=result.workouts||[]; workouts.push(...batch); pageCount=Number(result.page_count)||pageNo;
          if(batch.length && Math.min(...batch.map(w=>Date.parse(w.start_time)||0))<cutoff) break;
          pageNo++;
        }
        let templates=[],historyMaxLoads={};
        try { ({templates,historyMaxLoads}=await reportExerciseData(c,session.tokens,workouts)); } catch { /* report remains available without enrichment */ }
        const report=buildWorkoutReport(workouts,days,new Date(),lang,templates,historyMaxLoads);
        const content=renderWorkoutReportPage(report,days,lang,t,esc);
        return respond(page(lang,content));
      }
      if(url.pathname==="/"&&request.method==="GET"){
        const connected=Boolean(session.tokens);
        const auth=connected
          ?`<p><span class='ok'>✅ ${esc(t(lang,"connected"))}</span> · <form method='post' action='/auth/logout' style='display:inline'>${csrfField}<button class='text-link' style='background:none;border:0;box-shadow:none;min-height:0;padding:0;color:#8dbaff'>${esc(t(lang,"disconnect"))}</button></form></p>`
          :`<p><a class='btn' href='/auth/login'>${esc(t(lang,"connect"))}</a></p>`;
        const banner=c.mockMode?`<p class='banner'>${esc(t(lang,"mock_banner"))}</p>`:"";
        return respond(page(lang,`${banner}<section class="hero"><span class="eyebrow">${esc(t(lang,"intro_eyebrow"))}</span><h2>${esc(t(lang,"intro_title"))}</h2><p>${esc(t(lang,"intro_text"))}</p></section><div class="status-row">${auth}</div><section class="report-cta-panel"><div><span class="eyebrow">${lang==="pt"?"ACOMPANHE SUA EVOLUÇÃO":"TRACK YOUR PROGRESS"}</span><h3>${lang==="pt"?"Seu relatório está a um clique":"Your training report is one click away"}</h3><p>${lang==="pt"?"Compare seus exercícios e prepare um resumo claro para enviar ao treinador.":"Compare exercise performance and prepare a clear summary for your coach."}</p></div><a class="btn report-cta-button" href="/report">📊 ${lang==="pt"?"Gerar relatório para o coach":"Generate coach report"} →</a></section><section class="report-cta-panel" style="margin-top:14px"><div><span class="eyebrow">${lang==="pt"?"PRONTO PARA OS STORIES":"READY FOR STORIES"}</span><h3>${lang==="pt"?"Sticker do último treino":"Last workout sticker"}</h3><p>${lang==="pt"?"Gere um PNG transparente para sobrepor à sua foto pós-treino.":"Create a transparent PNG overlay for your post-workout photo."}</p></div><a class="btn secondary" href="/sticker">✦ ${lang==="pt"?"Gerar sticker":"Generate sticker"} →</a></section><section class="report-cta-panel" style="margin-top:14px"><div><span class="eyebrow">${lang==="pt"?"CICLO COMPLETO":"FULL CYCLE"}</span><h3>${lang==="pt"?"Importar todas as semanas de uma vez":"Import every week at once"}</h3><p>${lang==="pt"?"Cole a planilha do Antifofista (A–F × semanas) e crie uma pasta por semana no Hevy.":"Paste the full A–F × weeks plan and create one Hevy folder per week."}</p></div><a class="btn secondary" href="/cycle">⇪ ${lang==="pt"?"Importar ciclo":"Import cycle"} →</a></section><div class="section-head import-section-head"><h3>${esc(t(lang,"import_title"))}</h3><span class="section-note">${esc(t(lang,"review_note"))}</span></div>
          <form method='post' action='/preview' enctype='multipart/form-data' data-loading='${lang==='pt'?'Analisando o treino…':'Analyzing the workout…'}'>${csrfField}<label for="workout-text">${esc(t(lang,"paste_label"))}</label>
          <textarea id='workout-text' name='text' rows='9' placeholder="${esc(t(lang,"paste_placeholder"))}"></textarea>
          <label for='week'>${esc(t(lang,"week_label"))}</label><select id='week' name='week'><option value='1'>${esc(t(lang,"week"))} 1</option><option value='2'>${esc(t(lang,"week"))} 2</option><option value='3'>${esc(t(lang,"week"))} 3</option><option value='4'>${esc(t(lang,"week"))} 4</option><option value='5'>${esc(t(lang,"week"))} 5</option><option value='6'>${esc(t(lang,"week"))} 6</option></select><p class='helper'>${esc(t(lang,"week_help"))}</p>
          <label for='workout-file'>${esc(t(lang,"file_label"))}</label><input id='workout-file' type='file' name='file' accept='.csv,.tsv,.txt'><div class="action-row"><button>${esc(t(lang,"preview_btn"))} →</button><a class="text-link" href='/report'>${esc(t(lang,"view_report"))} ↗</a></div></form><div class="divider"></div><p class="small">${esc(t(lang,"no_ai_note"))}</p>`));      }

      if(url.pathname==="/preview"&&request.method==="POST"){
        const bodyBytes=await readBodyLimited(request,2097152+65536);
        if(bodyBytes===null) return respond(page(lang,`<p class='warn'>${esc(t(lang,"file_too_large"))}</p>`),413);
        const boundedRequest=new Request(request.url,{method:request.method,headers:request.headers,body:bodyBytes});
        const form=await boundedRequest.formData();
        if(form.get("csrf")!==session.csrf) return respond(page(lang,`<p class='warn'>${esc(t(lang,"csrf_error"))}</p><p><a href='/'>${esc(t(lang,"back"))}</a></p>`),403);
        let sourceText=String(form.get("text")||"").trim();
        const upload=form.get("file");
        const selectedWeek=Number(form.get("week")||1);
        if(upload && typeof upload==="object" && upload.size>0){
          if(upload.size>2097152) return respond(page(lang,`<p class='warn'>${esc(t(lang,"file_too_large"))}</p>`),413);
          try { sourceText=spreadsheetToCoachText(await upload.text(),upload.name||"treino.csv",selectedWeek,lang); }
          catch(err) { return respond(page(lang,esc(err.message||err)),400); }
        } else if(sourceText.includes("|") && /(?:Semana|Week)\\s*\\d+/i.test(sourceText)){
          try { sourceText=spreadsheetToCoachText(sourceText,"treino.csv",selectedWeek,lang); }
          catch(err) { return respond(page(lang,esc(err.message||err)),400); }
        }
        let catalog,isMock,folders=[];
        if(session.tokens&&!c.mockMode){
          session.tokens=await ensureFresh(c,session.tokens);
          catalog=await exerciseCatalog(c,session.tokens); isMock=false;
          try{ folders=await routineFolders(c,session.tokens); }catch{ folders=[]; }
        } else { catalog=mockCatalog(); isMock=true; }
        const preview=buildPreview(sourceText,catalog);
        if(!preview.exercises.length)
          return respond(page(lang,`<p class='warn'>${esc(t(lang,"no_exercises"))}</p><p><a href='/'>${esc(t(lang,"back"))}</a></p>`));
        const rows=preview.exercises.map((ex,i)=>{
          const cands=[...(ex.match?[{name:ex.match,exercise_template_id:ex.exercise_template_id,confidence:ex.confidence,is_custom:ex.is_custom}]:[]),...ex.alternatives];
          const seen=new Set(),opts=[];
          // No reasonable match: never auto-pick a weak fuzzy guess (it used
          // to silently become a custom/wrong exercise). Force an explicit
          // choice: search the catalog or create a custom exercise.
          if(!ex.match) opts.push(`<option value='' selected>${esc(t(lang,"no_match"))}</option>`);
          for(const cand of cands){
            if(seen.has(cand.name)||!cand.exercise_template_id) continue;
            seen.add(cand.name);
            opts.push(`<option value='${esc(cand.exercise_template_id)}|${esc(cand.name)}'${cand.name===ex.match?" selected":""}>${esc(cand.name)} (${Math.round(cand.confidence*100)}%)${cand.is_custom?" · "+esc(t(lang,"custom_badge")):""}</option>`);
          }
          const warn=ex.needs_check?` <span class='warn'>⚠ ${esc(t(lang,"low_conf"))}</span>`:"";
          return `<article class='preview-row'>
            <div class='coach-cell'><span class='cell-label'>${esc(t(lang,"col_coach"))}</span><strong>${esc(ex.raw_name)}</strong></div>
            <div class='match-cell'><span class='cell-label'>${esc(t(lang,"col_match"))}</span><select name='ex_${i}' id='ex_${i}'>${opts.join("")}</select>${warn}
              <div class='ex-picker'><div class='ex-search-wrap'><svg class='ex-search-icon' viewBox='0 0 24 24' aria-hidden='true'><circle cx='11' cy='11' r='7'/><path d='m20 20-3.8-3.8'/></svg><input type='search' class='ex-search' data-target='ex_${i}' placeholder='${esc(t(lang,"search_exercise"))}' autocomplete='off' role='combobox' aria-expanded='false' aria-controls='ex_results_${i}' aria-autocomplete='list'><button type='button' class='ex-clear' data-clear-for='ex_${i}' aria-label='${esc(t(lang,"clear_search"))}' hidden>×</button></div>
              <div class='ex-results' id='ex_results_${i}' data-for='ex_${i}' role='listbox' hidden></div></div></div>
            <div class='conf-cell'><span class='conf-chip'>${Math.round(ex.confidence*100)}%</span><span class='conf-via'>${esc(ex.via)}</span></div>
            <div class='rx-cell'>
              <div class='rx-field'><label for='sets_${i}'>${esc(t(lang,"sets_label"))}</label><input id='sets_${i}' name='sets_${i}' value='${ex.sets}' inputmode='numeric'></div>
              <div class='rx-field'><label for='reps_${i}'>${esc(t(lang,"reps_label"))}</label><input id='reps_${i}' name='reps_${i}' value='${esc(ex.reps)}'></div>
              <div class='rx-field'><label for='rest_${i}'>${esc(t(lang,"rest_label"))}</label><input id='rest_${i}' name='rest_${i}' value='${ex.rest_seconds??""}' inputmode='numeric'></div>
            </div>
            <input type='hidden' name='notes_${i}' value='${esc(ex.notes||"")}'>
            <input type='hidden' name='raw_${i}' value='${esc(ex.raw_name)}'>
          </article>`;
        }).join("");
        return respond(page(lang,`<h2>${esc(t(lang,"preview_title"))}</h2>
          ${isMock?`<p class="banner">${esc(t(lang,c.mockMode?"mock_banner":"connect_banner"))} ${c.mockMode?"":`<a href='/auth/login'>${esc(t(lang,"connect"))}</a>`}</p>`:""}
          <form method='post' action='/approve' data-loading='${lang==='pt'?'Cadastrando no Hevy…':'Creating in Hevy…'}'>${csrfField}<label>${esc(t(lang,"routine_title"))}</label>
          <input name='title' value="${esc(preview.title||"")}">
          <label>${esc(t(lang,"folder_label"))}</label>
          <select name='folder_id'><option value=''>${esc(t(lang,"folder_none"))}</option>${folders.map(f=>`<option value='${esc(f.id)}'>${esc(f.title)}</option>`).join("")}<option value='create'>${esc(t(lang,"folder_new"))}</option></select>
          <input name='new_folder_title' placeholder='${esc(t(lang,"folder_new_placeholder"))}' style='margin-top:6px'>
          <input type='hidden' name='count' value='${preview.exercises.length}'>
          <div class='preview-list'><div class='preview-head' aria-hidden='true'><span>${esc(t(lang,"col_coach"))}</span><span>${esc(t(lang,"col_match"))}</span><span style='text-align:center'>${esc(t(lang,"col_conf"))}</span><span>${esc(t(lang,"col_sets"))} · ${esc(t(lang,"col_rest"))}</span></div>${rows}</div>
          <p><button>${esc(t(lang,"approve_btn"))}</button></p></form>
          <script id='catalog-data' type='application/json'>${JSON.stringify(catalog.map(x=>({id:x.id,title:x.title,custom:!!x.is_custom,kw:catalogKeywords(x.title),meta:[x.equipment||x.equipment_category,x.primary_muscle_group||x.muscle_group,x.is_custom?t(lang,"custom_badge"):null].filter(Boolean).map(v=>String(v).replace(/_/g,' ')).join(' · ')}))).replace(/</g,"\\u003c")}</script>
          <script>
          const CATALOG=JSON.parse(document.getElementById('catalog-data').textContent);
          const norm=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
          const CREATE_LABEL=${JSON.stringify(t(lang,"create_new"))};
          const NO_RESULTS=${JSON.stringify(t(lang,"no_results"))};
          document.querySelectorAll('.ex-search').forEach(inp=>{
            const box=document.querySelector(".ex-results[data-for='"+inp.dataset.target+"']");
            const sel=document.getElementById(inp.dataset.target);
            const clear=document.querySelector("[data-clear-for='"+inp.dataset.target+"']");
            let items=[],active=-1;
            const close=()=>{box.hidden=true;inp.setAttribute('aria-expanded','false');active=-1;};
            const position=()=>{if(box.hidden)return;const r=inp.getBoundingClientRect();
              const below=innerHeight-r.bottom,above=r.top;
              box.style.left=Math.max(8,r.left)+'px';
              box.style.width=Math.min(r.width,innerWidth-16)+'px';
              if(below<220&&above>below){box.style.top='auto';box.style.bottom=(innerHeight-r.top+6)+'px';box.style.maxHeight=Math.min(300,above-14)+'px';}
              else{box.style.bottom='auto';box.style.top=(r.bottom+6)+'px';box.style.maxHeight=Math.min(300,below-14)+'px';}};
            const pick=(value,label)=>{let o=[...sel.options].find(o=>o.value===value);
              if(!o){o=document.createElement('option');o.value=value;o.textContent=label;sel.appendChild(o);}
              sel.value=value;inp.value='';clear.hidden=true;close();sel.focus();};
            const setActive=i=>{active=i;items.forEach((b,j)=>{b.classList.toggle('active',j===i);
              if(j===i)b.scrollIntoView({block:'nearest'});});};
            const render=()=>{
              const q=norm(inp.value.trim());box.innerHTML='';items=[];active=-1;
              clear.hidden=!inp.value;
              if(q.length<2){close();return;}
              const found=CATALOG.map(x=>({x,n:norm(x.title),kw:norm(x.kw||'')}))
                .filter(o=>o.n.includes(q)||o.kw.includes(q))
                .sort((a,b)=>((a.n.startsWith(q)||a.kw.startsWith(q))?0:1)-((b.n.startsWith(q)||b.kw.startsWith(q))?0:1)
                  ||(a.x.custom?1:0)-(b.x.custom?1:0)||a.x.title.localeCompare(b.x.title))
                .slice(0,12).map(o=>o.x);
              if(!found.length){const d=document.createElement('div');d.className='ex-empty';d.textContent=NO_RESULTS;box.appendChild(d);}
              found.forEach(x=>{
                const b=document.createElement('button');b.type='button';b.className='ex-option';b.setAttribute('role','option');
                const main=document.createElement('span');main.className='ex-option-main';
                const title=document.createElement('span');title.className='ex-option-title';title.textContent=x.title;main.appendChild(title);
                if(x.meta){const meta=document.createElement('span');meta.className='ex-option-meta';meta.textContent=x.meta;main.appendChild(meta);}
                b.appendChild(main);
                if(sel.value===x.id+'|'+x.title){const c=document.createElement('span');c.className='ex-option-check';c.textContent='✓';b.appendChild(c);}
                b.addEventListener('mousedown',e=>e.preventDefault());
                b.onclick=()=>pick(x.id+'|'+x.title,x.title+' (manual)');
                box.appendChild(b);items.push(b);});
              const title=inp.value.trim();
              const b=document.createElement('button');b.type='button';b.className='ex-option ex-create';b.setAttribute('role','option');
              const plus=document.createElement('span');plus.className='ex-create-plus';plus.textContent='+';b.appendChild(plus);
              const main=document.createElement('span');main.className='ex-option-main';
              const ct=document.createElement('span');ct.className='ex-option-title';ct.textContent=CREATE_LABEL+': \u201c'+title+'\u201d';main.appendChild(ct);b.appendChild(main);
              b.addEventListener('mousedown',e=>e.preventDefault());
              b.onclick=()=>pick('create|'+title,CREATE_LABEL+': '+title);
              box.appendChild(b);items.push(b);
              box.hidden=false;inp.setAttribute('aria-expanded','true');position();
            };
            inp.addEventListener('input',render);
            inp.addEventListener('focus',()=>{if(inp.value.trim().length>=2)render();});
            inp.addEventListener('keydown',e=>{
              if(e.key==='Escape'){close();return;}
              if(box.hidden||!items.length)return;
              if(e.key==='ArrowDown'){e.preventDefault();setActive(Math.min(items.length-1,active+1));}
              else if(e.key==='ArrowUp'){e.preventDefault();setActive(Math.max(0,active-1));}
              else if(e.key==='Enter'&&active>=0){e.preventDefault();items[active].click();}
            });
            clear.addEventListener('click',()=>{inp.value='';clear.hidden=true;close();inp.focus();});
            document.addEventListener('click',e=>{if(!box.contains(e.target)&&e.target!==inp&&e.target!==clear)close();});
            addEventListener('scroll',position,true);
            addEventListener('resize',position);
          });
          </script>`));
      }

      if(url.pathname==="/approve"&&request.method==="POST"){
        const form=await request.formData();
        if(form.get("csrf")!==session.csrf) return respond(page(lang,`<p class='warn'>${esc(t(lang,"csrf_error"))}</p><p><a href='/'>${esc(t(lang,"back"))}</a></p>`),403);
        const count=Math.min(100,Math.max(0,+form.get("count")||0)), approved=[], unresolved=[];
        for(let i=0;i<count;i++){
          const [tid,...rest]=String(form.get(`ex_${i}`)||"").split("|");
          if(!tid){ unresolved.push(String(form.get(`raw_${i}`)||`#${i+1}`)); continue; }
          approved.push({exercise_template_id:tid,match:rest.join("|"),
            sets:Math.min(20,Math.max(1,+form.get(`sets_${i}`)||1)),reps:String(form.get(`reps_${i}`)||""),
            rest_seconds:form.get(`rest_${i}`)?Math.min(3600,Math.max(0,+form.get(`rest_${i}`)||0)):null,
            notes:String(form.get(`notes_${i}`)||"")||null});
        }
        if(unresolved.length) return respond(page(lang,`<p class='warn'>${esc(t(lang,"unresolved"))}${esc(unresolved.join(", "))}. ${esc(t(lang,"no_match"))}</p><p><a href='/'>${esc(t(lang,"back"))}</a></p>`),400);
        if(!approved.length) return respond(page(lang,`<p class='warn'>${esc(t(lang,"empty_approve"))}</p><p><a href='/'>${esc(t(lang,"back"))}</a></p>`),400);
        const toCreate=approved.filter(a=>a.exercise_template_id==="create");
        if(toCreate.length&&!c.mockMode&&session.tokens){
          session.tokens=await ensureFresh(c,session.tokens);
          try{
            for(const a of toCreate) a.exercise_template_id=await createCustomExercise(c,session.tokens,a.match);
          }catch(err){
            if(err.status===401||err.status===403)
              return respond(page(lang,`<p class='warn'>${esc(t(lang,"create_scope_error"))}</p><p><a class='btn' href='/auth/login?extra=modify-exercise'>${esc(t(lang,"reconnect"))}</a></p><p><a href='/'>${esc(t(lang,"back"))}</a></p>`),403);
            throw err;
          }
        } else {
          for(const a of toCreate) a.exercise_template_id=`new-exercise:${a.match}`;
        }
        let folderId=null;
        const folderSel=String(form.get("folder_id")||"");
        const newFolderTitle=String(form.get("new_folder_title")||"").trim();
        if(folderSel==="create"&&newFolderTitle){
          if(!c.mockMode&&session.tokens){
            session.tokens=await ensureFresh(c,session.tokens);
            folderId=await createRoutineFolder(c,session.tokens,newFolderTitle);
          } else folderId=`new-folder:${newFolderTitle}`;
        } else if(/^\d+$/.test(folderSel)) folderId=Number(folderSel);
        const payload=buildRoutinePayload(String(form.get("title")||""),approved,folderId);
        if(c.mockMode||!session.tokens)
          return respond(page(lang,`<p>${esc(t(lang,c.mockMode?"dry_run":"dry_run_not_connected"))}</p><pre>${esc(JSON.stringify(payload,null,2))}</pre><p><a href='/'>${esc(t(lang,"back"))}</a></p>`));
        session.tokens=await ensureFresh(c,session.tokens);
        const result=await hevyRequest(`${c.apiBase}/v1/routines`,{method:"POST",
          headers:{Authorization:`Bearer ${session.tokens.access_token}`,"Content-Type":"application/json"},
          body:JSON.stringify(payload)});
        return respond(page(lang,`<p class='ok'>✅ ${esc(t(lang,"created"))}</p><pre>${esc(JSON.stringify(result,null,2).slice(0,2000))}</pre><p><a href='/'>${esc(t(lang,"back"))}</a></p>`));
      }


      // ---------- full-cycle import ----------
      const cycleCatalog=async()=>{
        if(session.tokens&&!c.mockMode){ session.tokens=await ensureFresh(c,session.tokens);
          return {catalog:await exerciseCatalog(c,session.tokens),isMock:false}; }
        return {catalog:mockCatalog(),isMock:true};
      };
      const buildCycle=(text,prefix,catalog,templateIds=null)=>{
        const parsed=parseCycleInput(text);
        const cycle=expandCycle(parsed,prefix||"Antifofista 04");
        const warnings=applyAbdominalEveryOtherDay(cycle);
        const byTitle=new Map((catalog||[]).map(x=>[x.title,x]));
        const matchCache=new Map();
        for(const f of cycle.folders) for(const r of f.routines) for(const e of r.exercises){
          if(templateIds){
            // IDs approved in the preview travel with the form, so the
            // import invocation never re-fetches the exercise catalog.
            e.exercise_template_id=templateIds[e.exercise]||null;
            e.match=e.exercise_template_id?e.exercise:null; e.confidence=e.exercise_template_id?1:0; e.via="preview";
            if(!matchCache.has(e.exercise)) matchCache.set(e.exercise,{match:e.match});
            continue;
          }
          if(!matchCache.has(e.exercise)) matchCache.set(e.exercise,matchExercise(e.exercise,catalog));
          const m=matchCache.get(e.exercise);
          e.match=m.match; e.confidence=m.confidence; e.via=m.via;
          e.exercise_template_id=byTitle.get(m.match||"")?.id||null;
        }
        const unresolved=[...matchCache.entries()].filter(([,m])=>!m.match).map(([name])=>name);
        const resolvedIds={};
        for(const f of cycle.folders) for(const r of f.routines) for(const e of r.exercises)
          if(e.exercise_template_id) resolvedIds[e.exercise]=e.exercise_template_id;
        return {parsed,cycle,warnings,unresolved,resolvedIds};
      };
      // Client-carried import state (own account only, ids validated):
      // template ids from the preview, plus per-week folder id + done
      // titles from a previous attempt, so resume lists nothing.
      const parseTemplateIds=form=>{
        try{
          const raw=JSON.parse(String(form.get("template_ids")||""));
          if(!raw||typeof raw!=="object"||Array.isArray(raw)) return null;
          const out={};
          for(const [name,id] of Object.entries(raw).slice(0,120))
            if(name.length<=120&&/^[A-Za-z0-9_-]{1,64}$/.test(String(id))) out[name]=String(id);
          // Mock-preview ids must never reach a real account.
          if(Object.values(out).some(id=>id.startsWith("mock-"))) return null;
          return Object.keys(out).length?out:null;
        }catch{ return null; }
      };
      const parseKnownState=(form,week)=>{
        const folderIdRaw=String(form.get("known_folder_id")||"");
        let doneTitles=[];
        try{ const raw=JSON.parse(String(form.get("known_done")||"[]"));
          if(Array.isArray(raw)) doneTitles=raw.filter(t=>typeof t==="string"&&t.length<=80).slice(0,12);
        }catch{ /* ignore */ }
        if(!/^\d+$/.test(folderIdRaw)&&!doneTitles.length) return null;
        return {[week]:{folderId:/^\d+$/.test(folderIdRaw)?Number(folderIdRaw):null,doneTitles}};
      };
      if(url.pathname==="/cycle"&&request.method==="GET"){
        const pt=lang==="pt";
        return respond(page(lang,`<h2>${pt?"Importar ciclo completo":"Import full cycle"}</h2>
        <p>${pt?"<strong>Jeito mais fácil:</strong> copie a planilha inteira do Antifofista (Exercício · Semana 1–8 · Treinos A–F · ABDÔMEN · Cardio) e cole aqui de uma vez — nomes fundidos e observações soltas são tratados, e o preview mostra pastas → rotinas → exercícios antes de criar. Confira os contadores (ex.: 8 pastas · 48 rotinas). Prefere uma semana por vez? Cole tudo igual e desmarque as outras semanas no preview.":"<strong>Easiest:</strong> copy the whole spreadsheet (Exercise · Weeks 1–8 · Workouts A–F · ABS · Cardio) and paste it at once — fused names and loose notes are handled, and the preview shows folders → routines → exercises before creating. Check the counters (e.g. 8 folders · 48 routines). Prefer one week at a time? Paste everything anyway and uncheck the other weeks in the preview."}</p>
        ${c.mockMode?`<p class="banner">${esc(t(lang,"mock_banner"))}</p>`:(!session.tokens?`<p class="banner">${esc(t(lang,"connect_banner"))} <a href='/auth/login'>${esc(t(lang,"connect"))}</a></p>`:"")}
        ${cycleDraftNotice(pt)}
        <form id='cycle-form' method='post' action='/cycle/preview' data-loading='${pt?'Montando o preview do ciclo…':'Building the cycle preview…'}'>${csrfField}
        <label>${pt?"Prefixo das pastas":"Folder prefix"}</label>
        <input name='prefix' value='Antifofista 04'>
        <label>${pt?"Ciclo completo":"Full cycle"}</label>
        <textarea name='text' rows='16' placeholder='Semana 1&#10;TREINO A&#10;Supino Inclinado Smith 3x8a12&#10;...'></textarea>
        <div class="action-row"><button>${pt?"Montar preview do ciclo":"Build cycle preview"} →</button><a class="text-link" href='/'>${esc(t(lang,"back"))}</a></div></form>${cycleDraftScript(pt)}`));
      }
      if(url.pathname==="/cycle/preview"&&request.method==="POST"){
        const form=await request.formData();
        if(form.get("csrf")!==session.csrf) return respond(page(lang,`<p class='warn'>${esc(t(lang,"csrf_error"))}</p>`),403);
        const text=String(form.get("text")||""), prefix=String(form.get("prefix")||"Antifofista 04").trim();
        const {catalog,isMock}=await cycleCatalog();
        const {parsed,cycle,warnings,unresolved,resolvedIds}=buildCycle(text,prefix,catalog);
        const pt=lang==="pt";
        if(!cycle.counts.routines)
          return respond(page(lang,`<p class='warn'>${pt?"Não reconheci semanas/treinos nesse texto.":"No weeks/workouts recognized."}</p><p><a href='/cycle'>← ${pt?"Voltar":"Back"}</a></p>`));
        const tree=cycle.folders.map(f=>`<details ${f.week===cycle.folders[0].week?"open":""} style='border:1px solid var(--line);border-radius:13px;padding:12px 14px;margin:10px 0'>
          <summary style='cursor:pointer;font-weight:800'>📁 ${esc(f.name)} <span class='small'>· ${f.routines.length} ${pt?"rotinas":"routines"}</span></summary>
          ${f.routines.map(r=>`<details style='margin:8px 0 0 14px'><summary style='cursor:pointer;font-weight:700'>${pt?"Treino":"Workout"} ${esc(r.workout)} <span class='small'>· ${r.exercises.length} ${pt?"exercícios":"exercises"}</span></summary>
            <ul style='margin:6px 0 6px 18px;padding:0'>${r.exercises.map(e=>`<li>${esc(e.exercise)} — ${esc(e.prescription)}${e.notes?` <span class='small'>(${esc(e.notes)})</span>`:""} <span class='small'>→ ${e.match?esc(e.match)+" ("+Math.round(e.confidence*100)+"%)":"⚠ "+(pt?"sem match":"no match")}</span></li>`).join("")}</ul></details>`).join("")}
          </details>`).join("");
        return respond(page(lang,`<h2>${pt?"Confira o ciclo antes de criar":"Review the cycle before creating"}</h2>
        ${isMock?`<p class="banner">${esc(t(lang,c.mockMode?"mock_banner":"connect_banner"))} ${c.mockMode?"":`<a href='/auth/login'>${esc(t(lang,"connect"))}</a>`}</p>`:""}
        <p><strong>${cycle.counts.folders}</strong> ${pt?"pastas":"folders"} · <strong>${cycle.counts.routines}</strong> ${pt?"rotinas":"routines"} · <strong>${cycle.counts.exercises}</strong> ${pt?"exercícios":"exercises"} · <strong>${cycle.counts.sets}</strong> ${pt?"séries":"sets"} <span class='small'>(${esc(parsed.format)})</span></p>
        ${warnings.length?`<p class='warn'>⚠ ${pt?"Abdominal Máquina removido de B/D/F (DSDN)":"Machine crunch removed from B/D/F"}: ${warnings.map(w=>`s${w.week}${w.workout}`).join(", ")}</p>`:""}
        ${unresolved.length?`<p class='warn'>⚠ ${pt?"Sem match no catálogo":"No catalog match"}: ${esc(unresolved.join(", "))}</p>`:""}
        ${parsed.unparsed.length?`<p class='small'>${parsed.unparsed.length} ${pt?"linha(s) não reconhecida(s) — não serão importadas":"unrecognized line(s) — will not be imported"}.</p>`:""}
        ${cycleDraftNotice(pt)}
        <form id='cycle-import-form' method='post' action='/cycle/import' data-loading='${pt?'Cadastrando…':'Creating…'}'>${csrfField}
        <input type='hidden' name='prefix' value='${esc(prefix)}'>
        <input type='hidden' name='template_ids' value='${esc(JSON.stringify(resolvedIds))}'>
        <textarea name='text' hidden>${esc(text)}</textarea>
        <label>${pt?"Semanas a importar":"Weeks to import"}</label>
        <div style='display:flex;gap:12px;flex-wrap:wrap'>${cycle.folders.map(f=>`<label style='margin:0;font-weight:600'><input type='checkbox' name='week' value='${f.week}' checked style='width:auto'> s${String(f.week).padStart(2,"0")}</label>`).join("")}</div>
        ${unresolved.length?`<label style='font-weight:600'><input type='checkbox' name='create_unresolved' value='1' style='width:auto'> ${pt?"Criar exercícios personalizados para os sem match":"Create custom exercises for unmatched"}</label>`:""}
        ${(cycle.looseNotes||[]).length?`<fieldset style='border:1px solid var(--line);border-radius:13px;padding:12px 14px;margin:12px 0'><legend style='font-weight:800;padding:0 6px'>📝 ${pt?"Observações da planilha — escolha onde anexar":"Spreadsheet observations — choose where to attach"}</legend>
        <p class='small'>${pt?"A cópia da planilha não diz de qual exercício/semana cada observação é, então nada é anexado sozinho: escolha o exercício destino (ou deixe “não anexar”) e se vale pra todas as semanas ou só uma. A nota entra no exercício no Hevy.":"The spreadsheet copy does not say which exercise/week each observation belongs to, so nothing is attached automatically: pick the target exercise (or leave “do not attach”) and whether it applies to all weeks or one. The note lands on the exercise in Hevy."}</p>
        ${cycle.looseNotes.map((note,i)=>{
          const names=[...new Set(cycle.folders.flatMap(f=>f.routines.filter(r=>!note.workout||r.workout===note.workout).flatMap(r=>r.exercises.map(e=>e.exercise))))];
          return `<div style='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0'><span style='flex:1 1 220px'><strong>${pt?"Treino":"Workout"} ${esc(note.workout||"—")}</strong> · ${esc(note.text)}</span>
          <select name='note_target_${i}' data-note-text='${esc(note.text)}' data-note-workout='${esc(note.workout||"")}' style='width:auto'><option value=''>${pt?"Não anexar":"Do not attach"}</option>${names.map(n=>`<option value='${esc(n)}'>${esc(n)}</option>`).join("")}</select>
          <select name='note_weeks_${i}' style='width:auto'><option value='all'>${pt?"Todas as semanas":"All weeks"}</option>${cycle.folders.map(f=>`<option value='${f.week}'>${pt?"Só semana":"Only week"} ${f.week}</option>`).join("")}</select></div>`;
        }).join("")}</fieldset>`:""}
        ${tree}
        <div id='cycle-progress' aria-live='polite' style='margin:14px 0'></div>
        <div class="action-row"><button id='cycle-import-btn'>${pt?"Importar semanas selecionadas":"Import selected weeks"} →</button><a class="text-link" href='/cycle'>← ${pt?"Editar texto":"Edit text"}</a></div>
        <p class='small'>${pt?"A importação roda semana por semana (uma requisição por semana, dentro do limite da Cloudflare) e mostra o progresso aqui, sem sair desta tela. Retomável: rodar de novo pula o que já foi criado nesta sessão; em conta grande conferimos só as pastas recentes (pra caber no limite) e avisamos se isso acontecer.":"Import runs week by week (one request per week, within Cloudflare limits) with progress shown here, without leaving this screen. Resumable: re-running skips what this session already created; on large accounts we only check recent folders (to fit the limits) and say when that happens."}</p></form>
        <style>@keyframes cycle-spin{to{transform:rotate(360deg)}}.cycle-spinner{display:inline-block;width:14px;height:14px;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;border-radius:50%;animation:cycle-spin .7s linear infinite;vertical-align:-2px;margin-right:8px}.cycle-bar{height:10px;border:1px solid var(--line);border-radius:999px;overflow:hidden;background:rgba(255,255,255,.06);margin:10px 0}.cycle-bar-fill{height:100%;width:0;background:var(--accent,#4c91ff);transition:width .35s ease}</style>
        ${cycleDraftScript(pt,{text,prefix})}
        <script>
        (()=>{const form=document.getElementById('cycle-import-form');if(!form)return;
        const box=document.getElementById('cycle-progress');const pt=${pt};
        const weekState={}; // week -> {folder_id, done_titles} for resume
        const savedProgress=window.__coachlinkCycleDraft?window.__coachlinkCycleDraft.getProgress():null;
        if(savedProgress)for(const [w,st] of Object.entries(savedProgress.weeks||{}))
          weekState[w]={folder_id:st.folder_id??null,done_titles:st.done_titles||[]};
        const persistProgress=(totals,pending)=>{if(window.__coachlinkCycleDraft)
          window.__coachlinkCycleDraft.saveProgress({weeks:weekState,totals,pendingWeeks:pending});};
        const L=pt?{wait:'aguardando',week:'Semana',of:'de',workout:'Treino',starting:'preparando…',created:'criadas',skipped:'já existiam',failed:'falhas',dry:'seriam criadas (prévia sem conexão)',done:'Importação concluída',resume:'Retomar / rodar de novo (pula existentes)',net:'falha de rede nesta semana — contexto mantido, retome pra tentar de novo',folderFallback:'Hevy não permitiu criar pastas — rotinas sem pasta, nome da pasta no título.',elapsed:'há',retry:'Tentar novamente',retryIn:'Tentar novamente em',pending:'ficaram pendentes',onlyMissing:'só as que faltaram; as criadas são puladas'}
                  :{wait:'waiting',week:'Week',of:'of',workout:'Workout',starting:'preparing…',created:'created',skipped:'already existed',failed:'failed',dry:'would be created (not-connected preview)',done:'Import finished',resume:'Resume / re-run (skips existing)',net:'network failure this week — context kept, resume to retry',folderFallback:'Hevy did not allow folder creation — routines without folders, folder name in the title.',elapsed:'for',retry:'Retry',retryIn:'Retry in',pending:'left pending',onlyMissing:'only the missing ones; created ones are skipped'};
        form.addEventListener('submit',async ev=>{
          ev.preventDefault();
          if(window.__coachlinkCycleDraft)window.__coachlinkCycleDraft.save();
          const weeks=[...form.querySelectorAll("input[name='week']:checked")].map(i=>i.value);
          if(!weeks.length)return;
          // Immediate feedback, synchronously on click: never a black/blank
          // screen while the first week request is in flight.
          const btn=document.getElementById('cycle-import-btn');
          btn.disabled=true;btn.setAttribute('aria-busy','true');
          btn.innerHTML='<span class="cycle-spinner" aria-hidden="true"></span>'+L.week+' 1 '+L.of+' '+weeks.length+' — '+L.starting;
          box.innerHTML='<p id="cycle-status" style="font-weight:800;margin:0"><span class="cycle-spinner" aria-hidden="true"></span><span id="cycle-status-text">'+L.week+' 1 '+L.of+' '+weeks.length+' — '+L.starting+'</span></p>'
            +'<div class="cycle-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="cycle-bar"><div class="cycle-bar-fill" id="cycle-bar-fill"></div></div>'
            +'<ul style="margin:0;padding-left:18px">'+weeks.map(w=>'<li id="cycle-week-'+w+'">📁 s'+String(w).padStart(2,'0')+' — '+L.wait+'</li>').join('')+'</ul>'
            +'<p id="cycle-total" style="font-weight:800"></p>';
          box.scrollIntoView({behavior:'smooth',block:'center'});
          const statusText=document.getElementById('cycle-status-text');
          const bar=document.getElementById('cycle-bar'),fill=document.getElementById('cycle-bar-fill');
          const startedAt=Date.now();let currentLabel=statusText.textContent;
          const tick=setInterval(()=>{statusText.textContent=currentLabel+' ('+L.elapsed+' '+Math.round((Date.now()-startedAt)/1000)+'s)';},1000);
          const setStatus=(label,pct)=>{currentLabel=label;statusText.textContent=label;
            if(window.__coachlinkLoading)window.__coachlinkLoading.set(label+' — '+(pt?'não feche esta tela':'do not close this screen'),pct);
            btn.innerHTML='<span class="cycle-spinner" aria-hidden="true"></span>'+label;
            const v=Math.max(0,Math.min(100,Math.round(pct)));fill.style.width=v+'%';bar.setAttribute('aria-valuenow',String(v));};
          let created=0,skipped=0,failed=0,dry=0,fallback=false;const pendingWeeks=[];let retryAfter=0;
          try{
          for(let wi=0;wi<weeks.length;wi++){
            const w=weeks[wi],li=document.getElementById('cycle-week-'+w);
            const basePct=wi/weeks.length*100,weekPct=100/weeks.length;
            setStatus(L.week+' '+(wi+1)+' '+L.of+' '+weeks.length+' (s'+String(w).padStart(2,'0')+') — '+L.starting,basePct);
            li.textContent='📁 s'+String(w).padStart(2,'0')+' — '+L.starting;
            try{
              const fd=new FormData(form);fd.delete('week');fd.append('week',w);fd.append('stream','1');
              const st=weekState[w];
              if(st){if(st.folder_id!=null)fd.append('known_folder_id',String(st.folder_id));
                fd.append('known_done',JSON.stringify(st.done_titles||[]));}
              const res=await fetch('/cycle/import-week',{method:'POST',body:new URLSearchParams(fd),headers:{Accept:'application/x-ndjson'}});
              if(!res.ok){const data=await res.json().catch(()=>({}));throw new Error(data.error||('HTTP '+res.status));}
              let data=null;
              const handle=ev2=>{
                if(ev2.type==='progress'){
                  setStatus(L.week+' '+(wi+1)+' '+L.of+' '+weeks.length+' · '+L.workout+' '+ev2.title+' ('+ev2.routine+'/'+ev2.routines+')',
                    basePct+weekPct*(ev2.routines?ev2.routine/ev2.routines:0));
                  li.textContent='📁 s'+String(w).padStart(2,'0')+' — '+L.workout+' '+ev2.title+' ('+ev2.routine+'/'+ev2.routines+')';
                }else if(ev2.type==='done')data=ev2;
                else if(ev2.type==='error')throw new Error(ev2.error||L.net);
              };
              if(res.body&&res.body.getReader){
                const reader=res.body.getReader(),decoder=new TextDecoder();let buf='';
                for(;;){const{done,value}=await reader.read();if(done)break;
                  buf+=decoder.decode(value,{stream:true});
                  let nl;while((nl=buf.indexOf('\n'))>=0){const line=buf.slice(0,nl).trim();buf=buf.slice(nl+1);
                    if(line)handle(JSON.parse(line));}}
                if(buf.trim())handle(JSON.parse(buf.trim()));
              }else{
                const textBody=await res.text();
                for(const line of textBody.split('\n'))if(line.trim())handle(JSON.parse(line));
              }
              if(!data)throw new Error(L.net);
              if(data.template_ids&&Object.keys(data.template_ids).length){
                const hidden=form.querySelector("input[name='template_ids']");
                if(hidden)hidden.value=JSON.stringify(data.template_ids);}
              if(data.dry_run){dry+=data.routines||0;li.textContent='📁 '+data.folder+' — '+(data.routines||0)+' '+L.dry;}
              else{created+=data.created||0;skipped+=data.skipped||0;failed+=data.failed||0;fallback=fallback||!!data.folder_fallback;
                weekState[w]={folder_id:data.folder_id??null,done_titles:data.done_titles||[]};
                if((data.failed||0)>0){pendingWeeks.push(w);retryAfter=Math.max(retryAfter,data.retry_after_seconds||0);li.style.color='var(--warning)';}
                li.textContent='📁 '+data.folder+' — '+(data.created||0)+' '+L.created+' · '+(data.skipped||0)+' '+L.skipped+' · '+(data.failed||0)+' '+L.failed
                  +((data.folder_check==='partial'||data.duplicate_check==='partial')?' ℹ '+(pt?'conta grande: conferimos só as pastas recentes; se já existia pasta com esse nome, pode ter duplicado — dá uma olhada no Hevy':'large account: we only checked recent folders; if a folder with this name already existed, it may have been duplicated — take a look in Hevy'):'')
                  +((data.items||[]).filter(i=>i.status==='failed').map(i=>' ✖ '+i.title+': '+(i.reason||'')).join(''));}
            }catch(err){failed++;pendingWeeks.push(w);li.style.color='var(--warning)';li.textContent='📁 s'+String(w).padStart(2,'0')+' — ✖ '+(err&&err.message?err.message:L.net);}
            setStatus(L.week+' '+(wi+1)+' '+L.of+' '+weeks.length+' ✓',(wi+1)/weeks.length*100);
            document.getElementById('cycle-total').textContent=(dry?dry+' '+L.dry:created+' '+L.created+' · '+skipped+' '+L.skipped+' · '+failed+' '+L.failed)+(fallback?' ⚠ '+L.folderFallback:'');
            if(!dry)persistProgress({created,skipped,failed},[...pendingWeeks]);
            if(wi<weeks.length-1)await new Promise(r=>setTimeout(r,800)); // pace weeks, avoid Hevy 429
          }
          }finally{clearInterval(tick);}
          const total=document.getElementById('cycle-total');
          if(pendingWeeks.length&&!dry){
            total.textContent='⚠ '+pendingWeeks.map(w=>'s'+String(w).padStart(2,'0')).join(', ')+' '+L.pending+' — '+total.textContent;
            const secs=Math.max(5,retryAfter||15);
            const rb=document.createElement('button');rb.type='button';rb.disabled=true;rb.style.marginTop='10px';
            box.appendChild(rb);
            let left=secs;rb.textContent='⏳ '+L.retryIn+' '+left+'s ('+L.onlyMissing+')';
            const cd=setInterval(()=>{left--;if(left<=0){clearInterval(cd);rb.disabled=false;rb.textContent='↻ '+L.retry+' ('+L.onlyMissing+')';}
              else rb.textContent='⏳ '+L.retryIn+' '+left+'s ('+L.onlyMissing+')';},1000);
            rb.addEventListener('click',()=>{form.querySelectorAll("input[name='week']").forEach(i=>{i.checked=pendingWeeks.includes(i.value);});form.requestSubmit();});
          }else total.textContent=(failed?'⚠ ':'✅ ')+L.done+': '+total.textContent;
          statusText.textContent=total.textContent;
          if(window.__coachlinkLoading)window.__coachlinkLoading.hide();
          btn.disabled=false;btn.removeAttribute('aria-busy');btn.textContent='↻ '+L.resume;
        });})();
        </script>`));
      }
      // One week per invocation: the whole 8-week cycle in a single Worker
      // request blew the free-plan subrequest budget (~50) on 28/12
      // (48/48 failed, nothing created). The preview client calls
      // /cycle/import-week sequentially; /cycle/import stays as the
      // no-JS/resume form and also processes a single week per submit
      // when several are selected it imports the first pending week and
      // tells the user to resubmit (idempotent skip makes that safe).
      const runCycleImport=async(form,selectedWeeks,onProgress=null)=>{
        const text=String(form.get("text")||""), prefix=String(form.get("prefix")||"Antifofista 04").trim();
        const pt=lang==="pt";
        // Subrequest budget per week invocation (free plan ~50), worst
        // case on a huge account, normal path (preview template ids):
        //   token refresh 1 + folder scan <=3 + folder create 1
        //   + routines scan <=2 (only if folder pre-existed)
        //   + routine creates 6 = 13. GET 429-retry doubles the scans
        //   (+5) = 18. Legacy form without template ids adds the bounded
        //   catalog (<=10 pages, +10 retry) = 38. Custom exercises add
        //   1 POST per distinct unresolved name (capped below).
        // Nothing here pages through the whole account anymore.
        const templateIds=parseTemplateIds(form);
        const isMock=c.mockMode||!session.tokens;
        let catalog=null;
        if(!templateIds){ const got=await cycleCatalog(); catalog=got.catalog; }
        const {cycle,unresolved,resolvedIds}=buildCycle(text,prefix,catalog,templateIds);
        const knownState=parseKnownState(form,selectedWeeks[0]);
        const noteChoices=(cycle.looseNotes||[]).map((note,i)=>({text:note.text,workout:note.workout,target:String(form.get(`note_target_${i}`)||""),weeks:String(form.get(`note_weeks_${i}`)||"all")}));
        applyLooseNotes(cycle,noteChoices);
        if(unresolved.length&&form.get("create_unresolved")!=="1"&&!isMock&&session.tokens)
          return {error:(pt?"Sem match (marque criar personalizados ou ajuste o texto): ":"Unmatched (check create-custom or fix the text): ")+unresolved.join(", "),status:400,text,prefix,noteChoices,unresolved,resolvedIds};
        if(unresolved.length>12&&!isMock&&session.tokens)
          return {error:pt?`Muitos exercícios sem match (${unresolved.length}) pra criar numa semana só sem estourar o limite da Cloudflare — ajuste os nomes no texto e monte o preview de novo.`:`Too many unmatched exercises (${unresolved.length}) to create in one week within Cloudflare limits — fix the names and rebuild the preview.`,status:400,text,prefix,noteChoices,unresolved,resolvedIds};
        const toPayload=(routine,folderId)=>{
          const exercises=routine.exercises.map(e=>{
            const rx=e.parsed;
            const sets=rx.kind==="duration"
              ?[{type:"normal",weight_kg:null,reps:null,distance_meters:null,duration_seconds:rx.duration_minutes*60,custom_metric:null,rep_range:null}]
              :Array.from({length:rx.sets||1},()=>({type:"normal",weight_kg:null,reps:rx.rep_range?null:(/^\d+$/.test(rx.reps||"")?+rx.reps:null),distance_meters:null,duration_seconds:null,custom_metric:null,rep_range:rx.rep_range||null}));
            return {exercise_template_id:e.exercise_template_id,superset_id:null,rest_seconds:null,notes:e.notes||null,sets};
          });
          return {routine:{title:routine.title,folder_id:folderId??null,notes:"Imported with CoachLink full-cycle import (approved in preview).",exercises}};
        };
        if(isMock||!session.tokens){
          const sel=cycle.folders.filter(f=>selectedWeeks.includes(f.week));
          const sample=sel[0]?.routines[0]?toPayload(sel[0].routines[0],null):null;
          return {dryRun:true,isMock,sel,sample,text,prefix,noteChoices,unresolved,resolvedIds};
        }
        session.tokens=await ensureFresh(c,session.tokens);
        const auth={Authorization:`Bearer ${session.tokens.access_token}`};
        // Custom exercises: one POST per distinct unresolved name, no
        // catalog scan (ids travel back to the client for later weeks).
        const customIds=new Map();
        for(const name of unresolved) customIds.set(name,await createCustomExercise(c,session.tokens,name,catalog||[]));
        for(const f of cycle.folders) for(const r of f.routines) for(const e of r.exercises)
          if(!e.exercise_template_id) e.exercise_template_id=customIds.get(e.exercise);
        const allTemplateIds={...resolvedIds,...Object.fromEntries(customIds)};
        let folderFallback=false;
        const adapter={
          findFolder:title=>findRoutineFolder(c,session.tokens,title),
          createFolder:async title=>{
            try{
              const result=await hevyRequest(`${c.apiBase}/v1/routine_folders`,{method:"POST",
                headers:{...auth,"Content-Type":"application/json"},
                body:JSON.stringify({routine_folder:{title}})});
              const id=result.routine_folder?.id??result.id;
              if(id==null) throw new Error("Hevy did not return the new folder id");
              return id;
            }catch(err){ if(err.status===401||err.status===403){ folderFallback=true; return null; } throw err; }
          },
          listRoutines:(folderId,expectedTitles)=>listRoutinesBounded(c,session.tokens,folderId,expectedTitles),
          createRoutine:async routine=>{
            const payload=toPayload(routine,routine.folder_id);
            payload.routine.title=routine.title;
            return hevyRequest(`${c.apiBase}/v1/routines`,{method:"POST",
              headers:{...auth,"Content-Type":"application/json"},body:JSON.stringify(payload)});
          },
        };
        // No batch-level retries: a 429 fails that routine and resume
        // (client state / bounded scan) skips what already landed.
        // Retrying inside the invocation is how budgets quietly double.
        const report=await importCycleBatch(cycle,adapter,{selectedWeeks,lang,maxRetries:0,routineDelayMs:400,knownState,onProgress:onProgress||undefined});
        return {report,folderFallback,text,prefix,noteChoices,unresolved,resolvedIds:allTemplateIds};
      };
      if(url.pathname==="/cycle/import-week"&&request.method==="POST"){
        const form=await request.formData();
        if(form.get("csrf")!==session.csrf) return json({ok:false,error:t(lang,"csrf_error")},403);
        const week=Number(form.get("week"));
        if(!(week>=1&&week<=8)) return json({ok:false,error:lang==="pt"?"Semana inválida.":"Invalid week."},400);
        const summarize=result=>{
          if(result.error) return {ok:false,error:result.error};
          if(result.dryRun){
            const folder=result.sel[0];
            return {ok:true,dry_run:true,week,folder:folder?.name||"",routines:folder?.routines.length||0};
          }
          const f=result.report.folders[0]||{name:"",created:0,skipped:0,failed:0,items:[],doneTitles:[]};
          return {ok:true,week,folder:f.name,created:f.created,skipped:f.skipped,failed:f.failed,
            folder_fallback:result.folderFallback,folder_id:f.folderId??null,
            done_titles:f.doneTitles||[],folder_check:f.folderCheck||"full",
            duplicate_check:f.duplicateCheck||"full",template_ids:result.resolvedIds||{},retry_after_seconds:result.report.retryAfterSeconds||null,failed_titles:f.items.filter(i=>i.status==="failed").map(i=>i.title),
            items:f.items.map(i=>({title:i.title,status:i.status,reason:i.reason||null}))};
        };
        if(form.get("stream")!=="1"){
          const result=await runCycleImport(form,[week]);
          const summary=summarize(result);
          return json(summary,summary.ok?200:(result.status||400));
        }
        // Streaming NDJSON progress (one event per routine) so the preview
        // shows "Semana 3 de 8 · Treino C" live instead of a black screen.
        // Refresh tokens before sealing the session cookie into the
        // streaming response headers.
        if(session.tokens&&!c.mockMode) session.tokens=await ensureFresh(c,session.tokens);
        const encoder=new TextEncoder();
        const stream=new ReadableStream({
          async start(controller){
            const send=obj=>controller.enqueue(encoder.encode(JSON.stringify(obj)+"\n"));
            try{
              send({type:"start",week});
              const result=await runCycleImport(form,[week],prog=>
                send({type:"progress",week:prog.week,title:prog.title,status:prog.status,
                      routine:prog.routine,routines:prog.routines}));
              const summary=summarize(result);
              send(summary.ok?{type:"done",...summary}:{type:"error",error:summary.error});
            }catch(err){
              send({type:"error",error:lang==="pt"
                ?"Algo deu errado nesta semana — contexto mantido, retome pra tentar de novo (existentes são puladas)."
                :"Something went wrong this week — context kept, resume to retry (existing items are skipped)."});
            }finally{ controller.close(); }
          }
        });
        return respond(stream,200,"application/x-ndjson; charset=utf-8",
          {"Cache-Control":"no-cache","X-Accel-Buffering":"no"});
      }
      if(url.pathname==="/cycle/import"&&request.method==="POST"){
        const form=await request.formData();
        if(form.get("csrf")!==session.csrf) return respond(page(lang,`<p class='warn'>${esc(t(lang,"csrf_error"))}</p>`),403);
        const selectedWeeks=form.getAll("week").map(Number).filter(n=>n>=1&&n<=8);
        const pt=lang==="pt";
        if(!selectedWeeks.length) return respond(page(lang,`<p class='warn'>${pt?"Selecione ao menos uma semana.":"Select at least one week."}</p><p><a href='/cycle'>←</a></p>`),400);
        // No-JS fallback: one week per submit (subrequest budget), resubmit
        // to continue — existing folders/routines are skipped.
        const week=selectedWeeks[0], remaining=selectedWeeks.slice(1);
        const result=await runCycleImport(form,[week]);
        const {text,prefix,noteChoices,unresolved,resolvedIds}=result;
        if(result.error) return respond(page(lang,`<p class='warn'>⚠ ${esc(result.error)}</p><p><a href='/cycle'>←</a></p>`),result.status||400);
        const resumeForm=(label,weeks,state=null)=>`<form id='cycle-resume-form' method='post' action='/cycle/import' data-loading='${pt?`Cadastrando semana ${weeks[0]}…`:`Creating week ${weeks[0]}…`}'>${csrfField}
        <input type='hidden' name='prefix' value='${esc(prefix)}'>
        <input type='hidden' name='template_ids' value='${esc(JSON.stringify(resolvedIds||{}))}'>
        ${state&&state.folderId!=null?`<input type='hidden' name='known_folder_id' value='${esc(state.folderId)}'>`:""}
        ${state&&state.doneTitles?.length?`<input type='hidden' name='known_done' value='${esc(JSON.stringify(state.doneTitles))}'>`:""}
        <textarea name='text' hidden>${esc(text)}</textarea>
        ${weeks.map(w=>`<input type='hidden' name='week' value='${w}'>`).join("")}
        ${unresolved.length?`<input type='hidden' name='create_unresolved' value='1'>`:""}
        ${noteChoices.map((choice,i)=>`<input type='hidden' name='note_target_${i}' data-note-text='${esc(choice.text)}' data-note-workout='${esc(choice.workout||"")}' value='${esc(choice.target)}'><input type='hidden' name='note_weeks_${i}' value='${esc(choice.weeks)}'>`).join("")}
        <div class="action-row"><button class='secondary'>${label}</button><a class="text-link" href='/'>${esc(t(lang,"home"))}</a></div></form>`;
        if(result.dryRun){
          const sel=result.sel;
          return respond(page(lang,`<p>${esc(t(lang,c.mockMode?"dry_run":"dry_run_not_connected"))}</p>
          <p><strong>${sel.length}</strong> ${pt?"pastas":"folders"} · <strong>${sel.reduce((n,f)=>n+f.routines.length,0)}</strong> ${pt?"rotinas seriam criadas":"routines would be created"} (${sel.map(f=>esc(f.name)).join(", ")}).</p>
          <pre>${esc(JSON.stringify(result.sample,null,2))}</pre>
          ${remaining.length?resumeForm(pt?`Continuar: importar semana ${remaining[0]} →`:`Continue: import week ${remaining[0]} →`,remaining):`<p><a href='/cycle'>← ${pt?"Voltar":"Back"}</a></p>`}${cycleDraftScript(pt,{text,prefix,weeks:remaining.length?remaining:selectedWeeks,notes:noteChoices})}`));
        }
        const report=result.report;
        const rows=report.folders.map(f=>`<li>📁 <strong>${esc(f.name)}</strong> — ${f.created} ${pt?"criada(s)":"created"}, ${f.skipped} ${pt?"já existia(m)":"already existed"}, ${f.failed} ${pt?"falha(s)":"failed"}${(f.folderCheck==="partial"||f.duplicateCheck==="partial")?`<br><span class='note'>ℹ ${pt?"Sua conta é grande, então pra não estourar o limite conferimos só as pastas recentes. Se já existia uma pasta com esse nome, pode ter duplicado — dá uma olhada no Hevy.":"Your account is large, so to stay within limits we only checked recent folders. If a folder with this name already existed, it may have been duplicated — take a look in Hevy."}</span>`:""}${f.items.filter(i=>i.status==="failed").map(i=>`<br><span class='warn'>✖ ${esc(i.title)}: ${esc(i.reason||"")}</span>`).join("")}</li>`).join("");
        const rerunState=report.folders[0]?{folderId:report.folders[0].folderId,doneTitles:report.folders[0].doneTitles}:null;
        const draftInitial={text,prefix,notes:noteChoices,
          weeks:report.failed?[week,...remaining]:(remaining.length?remaining:selectedWeeks),
          progress:{weeks:{[week]:{folder_id:rerunState?.folderId??null,done_titles:rerunState?.doneTitles||[],
            created:report.created,skipped:report.skipped,failed:report.failed}},
            pendingWeeks:report.failed?[week,...remaining]:remaining}};
        return respond(page(lang,`<h2>${report.failed?"⚠":"✅"} ${pt?"Importação do ciclo":"Cycle import"}: ${report.created} ${pt?"criadas":"created"} · ${report.skipped} ${pt?"puladas":"skipped"} · ${report.failed} ${pt?"falhas":"failed"}</h2>
        ${result.folderFallback?`<p class='warn'>⚠ ${pt?"O Hevy não permitiu criar pastas com esta permissão — rotinas foram criadas sem pasta, com o nome da pasta no título. Nada foi fingido.":"Hevy did not allow folder creation with this permission — routines were created without folders, folder name in the title. Nothing was faked."}</p>`:""}
        <ul>${rows}</ul>
        ${report.failed?`<p class='warn'>⚠ ${pt?`Semana ${week} ficou pendente (${report.failed} rotina(s) não criada(s)). Não avancei deixando pra trás: tente de novo esta semana — só as que faltaram, as criadas são puladas.`:`Week ${week} is pending (${report.failed} routine(s) not created). Retry this week — only the missing ones, created ones are skipped.`}</p>`
          +resumeForm(pt?"↻ Tentar novamente":"↻ Retry",[week,...remaining],rerunState)
          +`<script>(()=>{const b=document.currentScript.previousElementSibling.querySelector('button');if(!b)return;let left=${Math.max(5,report.retryAfterSeconds||15)};const label=b.textContent;b.disabled=true;b.textContent='⏳ '+( ${"pt"}?'Tentar novamente em':'Retry in')+' '+left+'s';const cd=setInterval(()=>{left--;if(left<=0){clearInterval(cd);b.disabled=false;b.textContent=label;}else b.textContent='⏳ '+( ${"pt"}?'Tentar novamente em':'Retry in')+' '+left+'s';},1000);})();</script>`
          :remaining.length?`<p class='small'>${pt?`Faltam as semanas ${remaining.join(", ")} — uma semana por requisição pra respeitar o limite da Cloudflare.`:`Weeks ${remaining.join(", ")} remain — one week per request to respect Cloudflare limits.`}</p>`+resumeForm(pt?`Continuar: importar semana ${remaining[0]} →`:`Continue: import week ${remaining[0]} →`,remaining)
          :resumeForm(pt?"↻ Retomar / rodar de novo (pula existentes)":"↻ Resume / re-run (skips existing)",selectedWeeks,rerunState)}${cycleDraftNotice(pt)}${cycleDraftScript(pt,draftInitial)}`));
      }

      return respond(page(lang,`<p>${esc(t(lang,"not_found"))}</p><p><a href='/'>${esc(t(lang,"home"))}</a></p>`),404);
    }catch(err){
      if(err?.status===429){
        const message=lang==="pt"?"A API do Hevy está limitando temporariamente as solicitações. Aguarde um pouco e tente novamente.":"Hevy's API is temporarily rate-limiting requests. Please wait a moment and try again.";
        return respond(page(lang,"<p class='warn'>"+message+"</p><p><a href='/'>"+esc(t(lang,"home"))+"</a></p>"),429);
      }
      if(err?.status===401){
        const message=lang==="pt"?"Sua conexão com o Hevy expirou ou foi revogada. Reconecte sua conta para continuar.":"Your Hevy connection expired or was revoked. Reconnect your account to continue.";
        return respond(page(lang,"<p class='warn'>"+message+"</p><p><a class='btn' href='/auth/login'>"+esc(t(lang,"reconnect"))+"</a></p>"),401);
      }
      if(err?.status===403){
        const message=lang==="pt"?"O Hevy recusou o acesso com as permissões atuais. Reconecte concedendo as permissões pedidas para continuar.":"Hevy refused access with the current permissions. Reconnect granting the requested permissions to continue.";
        return respond(page(lang,"<p class='warn'>"+message+"</p><p><a class='btn' href='/auth/login'>"+esc(t(lang,"reconnect"))+"</a></p>"),403);
      }
      // Show the sanitized Hevy error detail — the bare generic message hid
      // the real cause of the sticker failure on 28/12.
      const detail=String(err?.message||err||"").replace(/https?:\/\/\S+/g,"").replace(/Bearer\s+\S+/gi,"").replace(/\s+/g," ").trim().slice(0,200);
      return respond(page(lang,`<p class='warn'>${esc(t(lang,"generic_error"))}${detail?`<br><span class='small'>${esc(detail)}</span>`:""}</p><p><a href='/'>${esc(t(lang,"home"))}</a></p>`),502);
    }
  },
};
