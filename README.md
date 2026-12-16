# ⚽ Nekketsu Goal 3 — Remake Retro

Recreación inspirada en el clásico **Goal 3** (*Kunio-kun no Nekketsu Soccer League*, NES/Famicom 1993).

## 🚀 Roadmap del Proyecto

- **Fase 1 (Actual):** Prototipo jugable en **HTML5 / Canvas 2D + Web Audio chiptune** (sin instalación, corre en cualquier navegador).
- **Fase 2 (Próxima):** Port completo a **Godot 4** (GDScript, escenas `.tscn`, spritesheets dedicados y exportación a Windows/Linux/Web).

---

## 🛠️ Descargar Godot Engine (para la Fase 2)

Si todavía no tenés Godot instalado en tu PC, podés descargarlo gratis desde la página oficial (es liviano, ~60 MB y portable — no requiere instalación):

👉 **[Descargar Godot 4 Oficial](https://godotengine.org/download/)**

*(Recomendado: **Godot 4.x Standard** — no necesitás la versión .NET).*

---

## 🎮 Cómo jugar el prototipo HTML5

### Opción 1: Jugar en tu PC ahora mismo
1. Cloná el repositorio o descargá el ZIP:
   ```bash
   git clone https://github.com/Chace2005/goal3-remake.git
   ```
2. Abrí `index.html` con doble clic en tu navegador (Chrome, Edge, Firefox).

### Opción 2: GitHub Pages (jugar online desde un link)
En GitHub, andá a **Settings → Pages → Source: Deploy from a branch (`main` / `/ (root)`)** y en unos segundos vas a tener tu juego publicado en:
`https://chace2005.github.io/goal3-remake/`

---

## 🕹️ Controles

| Acción | 1P vs CPU | 2P Local (Jugador 1) | 2P Local (Jugador 2) |
| :--- | :--- | :--- | :--- |
| **Mover** | Flechas o `WASD` | `WASD` | Flechas |
| **Tiro / Piña (sin pelota)** | `Z` o `F` | `F` | `J` o `Num 1` |
| **Pase / Barrida** | `X` o `G` | `G` | `K` o `Num 2` |
| **Salto / Chilena** | `C`, `H` o `Espacio` | `H` o `Espacio` | `L` o `Num 3` |
| **Cambiar jugador** | `Shift` o `V` | `Q` | `U` o `Num 0` |
| **Pausa** | `P` | `P` | `P` |

### ⚡ ¿Cómo ejecutar Supertiros?
1. **Chilena / Cabezazo en el aire:** Saltá y presioná **Tiro** en el aire cuando tu barra `SUPER` esté al **45% o más**.
2. **Barra al 100%:** Cargá la barra haciendo pases o tumbando rivales; cuando titile `SUPER LISTO!`, tu próximo tiro será un supertiro automático.

---

## 👷 Profesiones, Herramientas y Supertiros incluidos

- 👨‍🚒 **Bomberos (Escuadrón Fuego):** Supertiro *Hidrante Infernal* · Golpe *¡Hachazo!* · Barrida *Espuma*
- 👨‍⚕️ **Médicos (Bisturí FC):** Supertiro *Jeringa Tóxica* (seda extra largo) · Golpe *¡Desfibrilador!* (electrocuta) · Barrida *Corte Bisturí* (sangrado intenso)
- 👷 **Albañiles (Mezcladora FC):** Supertiro *Taladro Hormigón* (perfora defensas) · Golpe *¡Mazazo!* (empuje brutal) · Barrida *Cemento*
- 👨‍🍳 **Chefs (Sartén FC):** Supertiro *Pizza Sierra* (zig-zag cortante) · Golpe *¡Sartenazo!* · Barrida *Aceite Hirviendo*
- 👮 **Policías (Patrulla FC):** Supertiro *Sirena Táctica* (curva + balizas) · Golpe *¡Porrazo!* · Barrida *Escudo Antidisturbios* (mayor alcance)
- ⚡ **Electricistas (Alto Voltaje):** Supertiro *10.000 Voltios* (electrocuta) · Golpe *¡Llavazo!* (chispazo) · Barrida *Cortocircuito*

## 🌪️ Estadios y Climas
- **Estadio Nekketsu:** Césped rápido clásico.
- **Tormenta y Barro:** Charcos que frenan la corrida y **rayos eléctricos** que caen sobre los charcos y electrocutan jugadores (y electrifican la pelota).
- **Desierto Salvaje:** Arena pesada con **tornados** que recorren la cancha y lanzan jugadores por el aire.
