# Identidade Visual & Design System — trem de nó

Documento técnico consolidado a partir do perfil `@tremdeno` para orientar o design de interface, a arquitetura de catálogo e o desenvolvimento front-end da loja virtual.

---

## 1. Identidade de Marca e Arquitetura Institucional

* **Nome da marca:** `trem de nó`
* **Assinatura de apoio:** `feito à mão`
* **Posicionamento:** *"gostinho de praia em Minas, jeitinho mineiro na Bahia"* — união entre o artesanato mineiro e a estética natural e solar do litoral.
* **Base operacional e origem:** Atuação inicial em Conselheiro Lafaiete (MG) e Congonhas (MG), com referência estética em Morro de São Paulo (BA).
* **Narrativa para a página "Sobre Nós":**
  * **Quem faz:** Isadora (criação artesanal, nó por nó), Gustavo e Ellen (gestão e empreendedorismo).
  * **Origem do nome:** Em Minas Gerais, *"trem"* representa tudo; *"nó"* representa o processo manual de cada peça.
  * **Propósito:** Incentivar um ritmo mais desacelerado e a conexão com a natureza por meio de peças feitas à mão.
* **Arquitetura de Navegação (Escalabilidade):** Como a marca declara atuar *"a princípio através do macramê"*, o menu principal da loja deve ser organizado por **uso/ambiente** — `decoração`, `mesa posta`, `bolsas` e `coleções` (ex: *primeiros nós*) — em vez de restringir a taxonomia exclusivamente à técnica do macramê.

---

## 2. Logotipo e Variações para Web

A marca oficial apresenta um lockup tipográfico integrado que precisa de adaptações específicas em SVG para garantir legibilidade em diferentes alturas de tela:

* **Anatomia do Lockup Principal:**
  * Palavras `trem`, `de` e `nó` em tipografia geométrica monolinear de cantos arredondados.
  * A haste direita do `m` desce continuamente para formar a haste do `d`, criando unidade visual de fio contínuo.
  * A base do `t` forma um gancho que sustenta a argola do símbolo da folha.
  * Expressão `feito à mão` em escrita manual orgânica (Verde Oliva) no quadrante inferior direito.
* **Variações obrigatórias (SVG):**
  * **Principal (Vertical/Lockup completo):** Uso em *footer*, página *Sobre Nós*, capa de e-mails transacionais e embalagens.
  * **Horizontal simplificada (`trem de nó` + folha):** Uso obrigatório no *header* fixo (desktop e mobile). Remover `feito à mão` abaixo de `120px` de largura para evitar perda de leitura.
  * **Símbolo isolado (Folha com 3 nós e argola):** Uso em selos de autenticidade, marca d'água sutil e estados de carregamento.
  * **Favicon / App Icon:** Símbolo da folha em Areia (`#EFE6D5`) centralizado sobre círculo Terracota (`#A85434`) com argola em Verde Oliva (`#A9A46B`).

---

## 3. Sistema de Cores e Design Tokens

A paleta é composta exclusivamente por tons terrosos e neutros quentes, evitando branco puro (`#FFFFFF`) como fundo geral e preto absoluto (`#000000`) para tipografia.

### 3.1. Paleta Principal e Semântica

| Token | Nome | HEX | Aplicação na Loja Virtual |
| :--- | :--- | :--- | :--- |
| `--brand-terracota` | Terracota | `#A85434` | CTAs primários (*adicionar à sacola*, *finalizar compra*), estados ativos, ícones de destaque e banners. |
| `--brand-terracota-hover` | Terracota Escuro | `#8E4428` | Estado `:hover` e `:active` de botões primários. |
| `--brand-areia` | Areia / Cru | `#EFE6D5` | Fundo principal das páginas (`body`), containers de destaque e texto sobre fundo Terracota. |
| `--brand-oliva` | Verde Oliva | `#A9A46B` | Tags de coleção/categoria, subtítulos secundários, blocos institucionais e detalhes do símbolo. |
| `--brand-cafe` | Marrom Café | `#523626` | Textos principais, títulos sobre fundos claros, preços e bordas de ênfase. |
| `--surface-card` | Off-White Quente | `#FAF7F2` | Fundo interno de fotos packshot, inputs de formulário e cards sobre fundo Areia. |
| `--surface-pure` | Branco Suave | `#FFFFFF` | Fundo de cards flutuantes (*Product Card* e modais) quando sobrepostos a fotografias ou ao fundo Areia. |

### 3.2. Swatches de Produto (Cores dos Barbantes)

Paleta auxiliar para renderizar os seletores visuais de cor na Página de Produto (PDP), refletindo os fios já ofertados no catálogo:

* **Cru:** `#EAE3D2`
* **Bege:** `#D6C3A5`
* **Camel:** `#B58D63`
* **Terracota:** `#A85434`
* **Verde Sálvia / Hortelã:** `#8FA093`
* **Verde Pinho (sazonal/Natal):** `#3E4D42`

### 3.3. Regras de Contraste (WCAG)

* **Sobre Terracota (`#A85434`):** Usar exclusivamente Areia (`#EFE6D5`) ou Branco (`#FFFFFF`). Não usar Marrom Café nem Verde Oliva para texto corrido sobre Terracota (baixo contraste em fontes pequenas).
* **Sobre Verde Oliva (`#A9A46B`):** Usar exclusivamente Marrom Café (`#523626`) para textos de corpo e preços. Evitar texto branco em tamanhos menores que `18px bold`.
* **Sobre Areia (`#EFE6D5`) e Off-White (`#FAF7F2`):** Usar Marrom Café (`#523626`) para texto principal e Terracota (`#A85434`) para links e subtítulos de destaque.

### 3.4. Bloco de Tokens (CSS / Tailwind v4)

```css
@theme {
  /* Cores da Marca */
  --color-brand-terracota: #A85434;
  --color-brand-terracota-hover: #8E4428;
  --color-brand-areia: #EFE6D5;
  --color-brand-oliva: #A9A46B;
  --color-brand-cafe: #523626;
  --color-brand-cafe-muted: #7A5C4B;

  /* Superfícies */
  --color-surface-card: #FAF7F2;
  --color-surface-white: #FFFFFF;
  --color-border-subtle: #DFD4C0;

  /* Tipografia */
  --font-display: "Quicksand", sans-serif;
  --font-editorial: "Plus Jakarta Sans", sans-serif;
  --font-sans: "DM Sans", sans-serif;

  /* Raios de Borda */
  --radius-card: 1.25rem;   /* 20px */
  --radius-media: 1rem;     /* 16px */
  --radius-pill: 9999px;
}
```

---

## 4. Tipografia e Hierarquia

A tipografia segue três papéis distintos, com predominância intencional de **caixa baixa (`lowercase`)** em títulos, tags e nomes de produtos:

| Papel | Características Visuais | Equivalente Google Fonts | Pesos e Uso |
| :--- | :--- | :--- | :--- |
| **Display de Marca** | Geométrica fina, monolinear, cantos arredondados (remete ao traço de fio). | `Quicksand` ou `Comfortaa` | `300 (Light)` / `400 (Regular)`. Títulos de seção (*como funciona*, *nossa história*) e chamadas institucionais. |
| **Display Editorial** | Sans-serif pesada e compacta, usada sobre fotografias de banners. | `Plus Jakarta Sans` ou `Montserrat` | `800 (ExtraBold)` / `900 (Black)`. *Hero banners* e capas de coleção, permitindo quebras visuais (`cas / ca / ta`) e camadas atrás do recorte da peça (`folhagem`). |
| **Corpo e Interface (UI)** | Sans-serif limpa, neutra e de alta legibilidade em telas pequenas. | `DM Sans` | `400 (Regular)`, `500 (Medium)`, `700 (Bold)`. Descrições, medidas, preços, filtros, menus e fluxo de checkout. |

* **Padrão de Título de Produto:** Combinar peso regular para o tipo de item + negrito para o nome próprio da peça na mesma linha (ex: `bolsa clutch` **maré**, `kit` **sálvia**, `porta-guardanapo` **folhagem**).

---

## 5. Componentes de UI para E-commerce

### 5.1. Botões e Tags (Badges)
* **Formato:** Pílula total (`border-radius: 9999px`) tanto para botões de ação quanto para tags de metadados.
* **Botão Primário:** Fundo Terracota (`#A85434`), texto Areia (`#EFE6D5`), peso `Medium`, caixa baixa.
* **Botão Secundário / Outline:** Fundo transparente, borda `1px solid #523626` (ou `#A85434`), texto na mesma cor da borda.
* **Badges de Categoria / Coleção / Escassez:** Pílulas compactas alternando entre três combinações conforme o fundo:
  * Areia (`#EFE6D5`) + texto Marrom Café (`#523626`)
  * Terracota (`#A85434`) + texto Areia (`#EFE6D5`)
  * Verde Oliva (`#A9A46B`) + texto Areia ou Marrom Café (preferir Marrom Café para textos pequenos).

### 5.2. Card de Produto (Vitrine)
Baseado diretamente na estrutura dos slides secundários do perfil:
* **Container:** Fundo Branco (`#FFFFFF`), `rounded-[20px]`, padding interno uniforme (`12px` a `16px`).
* **Mídia:** Container interno `rounded-[16px]` com fundo Off-White Quente (`#FAF7F2`) e proporção fixa `4:5` (ou `1:1` para packshots).
* **Cabeçalho do Card:** Badge discreta no canto superior esquerdo para status (`peça única` ou `pronta entrega`).
* **Rodapé do Card:**
  * Nome no padrão `categoria` **nome** em Marrom Café.
  * Subtítulo/composição em Verde Oliva (ex: `tapetinho de copo + porta-guardanapo`).
  * Indicadores de *swatches* disponíveis (bolinhas de `12px`) + preço (ou *"a partir de R$ 60"* para kits escalonados).

### 5.3. Componente "Compre o Look" (Hotspot Editorial)
* Replicar na Home ou em páginas de coleção o recurso visual visto nos posts da *bolsa clutch maré* e do *porta-guardanapo folhagem*: foto ambientada em tela cheia/metade da tela com pontos interativos (`hotspot`) conectados por uma linha fina branca a um mini-card flutuante do produto com link direto para a PDP.

### 5.4. Bloco "Nota Artesanal" (PDP)
* Componente de aviso fixado abaixo das especificações técnicas, com fundo Areia suave (`#EFE6D5`), borda sutil e ícone linear fino (`stroke: 1.5px`), exibindo dinamicamente alertas cadastrados no produto (variação de medidas por ser feito à mão, itens decorativos não inclusos, ou uso de ambientação assistida por IA).

---

## 6. Diretrizes de Motion Design

Traduzir a vinheta de abertura da marca para animações leves em **SVG + CSS / Framer Motion** (sem usar arquivos de vídeo pesados que prejudicam performance):

1. **Micro-interação no Header (Hover):** Ao passar o cursor sobre o logotipo, aplicar uma animação pendular curta (ex: `rotate(-8deg)` → `rotate(5deg)` → `rotate(0deg)` em `600ms`, `ease-out`, com `transform-origin: top center`) exclusivamente no grupo SVG da folha pendurada no `t`.
2. **Loader / Spinner de Checkout:** Utilizar o ícone isolado da folha em balanço pendular contínuo e suave durante o cálculo de frete ou geração de QR Code Pix.
3. **Abertura Institucional (Página "Sobre Nós"):** Executar uma única vez a coreografia completa: surgimento sequencial de `trem` → `de` → `nó` (stagger de `150ms`), queda com balanço amortecido da folha no gancho do `t` e *fade-in* final de `feito à mão`. Não utilizar como *preloader* bloqueante na Home para preservar métricas de LCP e taxa de conversão.

---

## 7. Direção Fotográfica e Galeria de Produto

* **Iluminação e Cenário:** Luz natural (sol direto suave ou difusa de janela) evidenciando relevo dos nós e franjas, sempre sobre elementos orgânicos (madeira natural, linho/algodão cru, cerâmica terracota e folhagens verdes).
* **Padrão de 3 Ângulos Obrigatórios por Produto na PDP:**
  1. **Ambientada (Lifestyle):** Peça em uso real (modelo vestindo a bolsa, mesa posta ou planta na parede) para comunicar escala e contexto.
  2. **Macro (Detalhe):** Close fechado nos pontos do macramê, argola de madeira ou fecho magnético para validar acabamento.
  3. **Packshot / Grade de Variações:** Peça isolada em fundo limpo Off-White Quente (`#FAF7F2`) mostrando todas as cores ou itens do kit lado a lado.

---

## 8. Modelagem de Catálogo e UX Writing

### 8.1. Requisitos de Variação e Estoque
O modelo de dados do e-commerce precisa suportar três cenários já existentes no perfil:
* **Peça Única (`stock = 1`):** Exibir selo `peça única` e mover automaticamente para estado esgotado após a reserva/compra (ex: *bolsa clutch maré*).
* **Variação Simples de Cor:** Mesmo preço, múltiplos *swatches* (ex: *cachepô cascata* em `terracota`, `bege` e `cru`).
* **Matriz Composta (Cor × Tamanho do Kit) com Preço Escalonado:** Preço varia conforme a quantidade (`kit com 4`, `kit com 6`, `kit com 8`), com disponibilidade assimétrica por cor (ex: no *porta-guardanapo folhagem*, `cru` tem 4/6/8 unidades, enquanto `verde hortelã` possui apenas kit único com 6). O seletor da PDP deve desabilitar automaticamente combinações sem estoque.

### 8.2. Tom de Voz e Microcopy
* **Estilo:** Direto, acolhedor e sem formalidade excessiva. Priorizar letras minúsculas em títulos, botões e rótulos de interface (mantendo maiúsculas apenas em nomes próprios, siglas de estados, "Pix" e "R$").
* **Estrutura Padrão da Ficha Técnica na PDP:**
  * **disponibilidade:** `pronta entrega` / `pronta entrega — peça única`
  * **composição (quando kit):** `6 porta-guardanapos + 6 tapetinhos de copo`
  * **medidas:** especificar dimensões com e sem alça/fio de pendurar (ex: `62 x 18 cm da base à ponta da franja; 74 cm com fio`)
  * **materiais:** `barbante 24 fios`, `argola de madeira`, `botão magnético`
  * **coleção:** `coleção primeiros nós`
* **Avisos Padronizados (Bloco Nota Artesanal):**
  * *"por serem feitos à mão, as peças podem apresentar pequenas variações de tamanho."*
  * *"vaso, planta e itens de mesa das fotos são sugestão de uso e não acompanham a peça."*
  * *"imagem ambientada produzida com apoio de IA a partir da foto real da peça."*
* **Logística e Pagamento (Fase Inicial):** Destacar na página do produto e no carrinho a opção de **retirada local / entrega regional** em Conselheiro Lafaiete (MG) e Congonhas (MG), além do pagamento facilitado via **Pix**.