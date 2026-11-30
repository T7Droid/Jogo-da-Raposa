# 🦊 Raposa na Natureza

![Three.js](https://img.shields.io/badge/Three.js-0.187-black?logo=threedotjs)
![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![WebGL](https://img.shields.io/badge/WebGL-3D%20Browser%20Game-990000)

Um jogo 3D de exploração, aventura e resgate desenvolvido diretamente para o navegador, onde você controla uma raposa por um vale natural com colinas, floresta, trilhas e uma lagoa navegável.

[![Jogar Agora](https://img.shields.io/badge/%F0%9F%A6%8A_JOGAR_AGORA-Abrir_no_Navegador-ff8826?style=for-the-badge)](https://t7droid.github.io/Jogo-da-Raposa/)

---

## Sobre o Projeto

Este projeto foi criado com o objetivo de **estudar desenvolvimento de jogos 3D na web utilizando a biblioteca Three.js** e JavaScript modular (sem engine visual externa).

Durante o desenvolvimento foram explorados conceitos práticos de jogos 3D em tempo real:
- **Geração procedural de mundo**: terreno com relevo, praia, lagoa e iluminação com pôr do sol dinâmico (`Sky` + `Water`).
- **Física e colisão acelerada**: cápsula de movimentação com `three-mesh-bvh` (`MeshBVH`), pulo com *coyote time*, modo furtivo e nado automático por profundidade.
- **Otimização gráfica**: renderização instanciada (`InstancedMesh`) para 150 árvores e 2.200 tufos de grama com shader de vento na GPU (`onBeforeCompile`), além de clonagem de modelos animados com `SkeletonUtils`.
- **Sistemas de gameplay e áudio**: IA simples de seguimento para os filhotes, trilha sonora em loop com *fade-in* e efeitos sonoros sintetizados via **Web Audio API**.
- **Interface responsiva**: HUD estilo arcade, bússola, minimapa topográfico e suporte completo a dispositivos móveis.

---

## 🎯 Objetivo do Jogo

Sua missão é **encontrar os 4 filhotes perdidos pelo vale e trazê-los de volta em segurança para a Toca Segura antes do anoitecer**!

- **Tempo inicial**: você tem **3 minutos (`03:00`)** a partir do momento em que começa a se mover.
- **Resgate dos filhotes**: ao se aproximar de um filhote perdido, ele passa a seguir você em formação — inclusive nadando pela lagoa se necessário. Leve-o até o anel verde da **Toca Segura** para deixá-lo protegido e ganhar **+20s** de bônus.
- **Luzes da Floresta**: há **15 orbes dourados** espalhados pelas clareiras, colinas e lagoa. Cada luz coletada concede **+5s** extras no cronômetro.
- **Faro da Raposa**: sempre que precisar de orientação, ative o faro para emitir um pulso e visualizar uma trilha no ar até o filhote perdido mais próximo (ou de volta à Toca Segura quando estiver guiando um filhote).
- **Recorde e modo livre**: ao salvar todos os filhotes a tempo, seu melhor tempo fica salvo no navegador (`localStorage`) e você pode continuar explorando livremente ou jogar novamente.

---

## ✨ Principais Recursos

- Terreno procedural (`300 × 300 m`) com cores por altitude e inclinação.
- Lagoa com água reflexiva animada, transição automática para nado e anéis de espuma.
- 150 árvores e 2.200 tufos de grama animados pelo vento na GPU + partículas de folhas.
- Bússola superior em tempo real e minimapa topográfico expansível.
- Trilha sonora ambiente em loop + efeitos sonoros procedurais.
- HUD arcade flutuante e adaptável para telas desktop e mobile.

---

## 🎮 Controles — Computador (Desktop)

| Tecla / Ação | Função |
| --- | --- |
| `W` `A` `S` `D` ou `Setas` | Mover a raposa |
| `Shift` | Correr / Nadar mais rápido |
| `Ctrl` ou `Q` | Agachar / Modo furtivo |
| `Space` | Pular |
| `F` | Ativar o **Faro da Raposa** |
| `M` | Ampliar / reduzir o minimapa |
| `N` | Ligar / silenciar a música de fundo |
| `Mouse` (arrastar / scroll) | Girar a câmera e ajustar o zoom |
| `C` | Centralizar a câmera atrás da raposa |
| `R` | Reposicionar a raposa no ponto inicial |

---

## 📱 Controles — Celular e Tablet (Mobile)

O jogo pode ser jogado **diretamente pelo navegador do celular ou tablet**, sem necessidade de teclado. Ao detectar tela sensível ao toque ou tela compacta, a interface tátil é exibida automaticamente:

- **Joystick Analógico (canto inferior esquerdo)**:
  - Arraste suavemente para caminhar ou até a borda do círculo para **correr / nadar rápido**.
- **Câmera por Toque**:
  - Arraste em qualquer área livre da tela para girar a câmera e use **pinça com dois dedos** para aproximar ou afastar o zoom.
- **Botões Táteis (canto inferior direito)**:
  - **Pular**: realiza o salto.
  - **Faro**: ativa a trilha luminosa até o próximo objetivo.
  - **Furtivo**: alterna o modo agachado/furtivo.
  - **Câm**: centraliza a câmera atrás da raposa.
- **Minimapa e Música**: toque no minimapa para ampliar/reduzir e no ícone de áudio (`🔊` / `🔇`) para controlar a trilha sonora.

---

## 🗂️ Estrutura do Projeto

```text
public/
├── audio/
│   └── full-ensemble.webm       # Trilha sonora em loop
├── models/
│   └── Fox.glb                  # Modelo 3D animado da raposa
└── favicon.svg                  # Ícone do jogo

src/
├── main.js                      # Bootstrap e loop principal (requestAnimationFrame)
├── config/
│   └── constants.js             # Constantes de física, mundo, desafio e assets
├── core/
│   ├── engine.js                # Cena, WebGLRenderer, Sky, luzes e OrbitControls
│   ├── collision.js             # Construção da malha estática e MeshBVH
│   └── input.js                 # Gerenciador de teclado e controles touch
├── world/
│   ├── terrain.js               # Relevo procedural e heightmap
│   ├── water.js                 # Lagoa e normal map procedural
│   ├── vegetation.js            # Árvores, grama (InstancedMesh) e shader de vento
│   ├── foxDen.js                # Toca Segura e área de entrega
│   └── particles.js             # Partículas de vento e folhas
├── entities/
│   ├── playerFox.js             # Raposa jogável, física, nado e câmera
│   ├── foxPups.js               # 4 filhotes perdidos e IA de seguimento
│   └── collectibles.js          # 15 Luzes da Floresta e partículas de coleta
├── systems/
│   ├── audio.js                 # Música de fundo e efeitos Web Audio API
│   ├── foxScent.js              # Sistema de Faro (trilha e pulso)
│   └── challenge.js             # Cronômetro, pôr do sol e modal de resultado
├── ui/
│   ├── hud.css                  # Estilos do HUD arcade, modais e mobile
│   ├── hud.js                   # Contadores, timer, toasts e sobreposições
│   └── radar.js                 # Bússola superior e minimapa topográfico
└── utils/
    └── math.js                  # PRNG determinístico, SpatialHash2D e helpers
```

---

## 🛠️ Tecnologias Utilizadas

- **[Three.js](https://threejs.org/)** — renderização WebGL, iluminação, sombras, shaders, `Sky`, `Water` e `GLTFLoader`.
- **[three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh)** — detecção de colisão de cápsula e raycasting acelerado por BVH.
- **[Vite](https://vite.dev/)** — servidor de desenvolvimento rápido e empacotamento para produção.
- **Web Audio API** — síntese de efeitos sonoros de coleta, faro, resgate e contagem regressiva.

---

## 🚀 Como Executar Localmente

Pré-requisitos: **Node.js 18+** e **npm**.

```bash
# 1. Instalar as dependências
npm install

# 2. Iniciar o servidor de desenvolvimento
npm run dev

# 3. Gerar o build de produção (pasta dist/)
npm run build

# 4. Pré-visualizar o build localmente
npm run preview
```

---

## 🌐 Publicação no GitHub Pages

O jogo está publicado e acessível online em: **https://t7droid.github.io/Jogo-da-Raposa/**

O projeto já está configurado com `base: './'` em `vite.config.js` e inclui o workflow em `.github/workflows/deploy.yml` para deploy automático na pasta `dist/` a cada `push` na branch `main`. Para ativar no GitHub, acesse **Settings → Pages** e selecione **GitHub Actions** como fonte de publicação.
