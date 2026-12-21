// Los objetivos, en orden. Siempre hay uno a la vista con una flecha que lleva hasta el sitio.
// ev: el evento que lo cumple (o hecho(): comprobación). lugar: a dónde apunta la flecha.
import { P } from './estado.js';
export const METAS = [
  { id: 'comprar', txt: 'Compra algo barato en el rastro', ev: 'comprar', lugar: 'rastro', premio: 0 },
  { id: 'limpiar', txt: 'Llévalo a tu piso (Nº 12) y límpialo en la mesa de trabajo', ev: 'limpiar', lugar: 'taller', premio: 20 },
  { id: 'anunciar', txt: 'Abre el móvil (Tab) y anúncialo en Chollazo', ev: 'anunciar', lugar: null, premio: 0 },
  { id: 'vender', txt: 'Espera ofertas en Mensajes y véndelo', ev: 'vender', lugar: null, premio: 30 },
  { id: 'dinero500', txt: 'Junta 500 € comprando barato y vendiendo caro', hecho: () => P.dinero >= 500, lugar: 'rastro', premio: 0 },
  { id: 'ropa', txt: 'Cómprate ropa en la Boutique para que te dejen entrar en NOVA', ev: 'ropa', hecho: () => P.estilo >= 3, lugar: 'boutique', premio: 0 },
  { id: 'disco', txt: 'Entra en NOVA esta noche (abre a las 23:00)', ev: 'disco', lugar: 'disco', premio: 0 },
  { id: 'bailar', txt: 'Sal a la pista y baila', ev: 'bailar', lugar: 'pista', premio: 50 },
  { id: 'casino', txt: 'Prueba suerte en el Gran Casino', ev: 'casino', lugar: 'casino', premio: 0 },
  { id: 'popular', txt: 'Hazte Popular (150 de fama)', hecho: () => P.fama >= 150, lugar: 'disco', premio: 200 },
  { id: 'dinero5k', txt: 'Junta 5.000 €', hecho: () => P.dinero >= 5000, lugar: 'rastro', premio: 0 },
  { id: 'vip', txt: 'Entra en la zona VIP de NOVA (estilo 12 y Popular)', ev: 'vip', lugar: 'vip', premio: 500 },
  { id: 'estrella', txt: 'Sé la Estrella de la noche (400 de fama)', hecho: () => P.fama >= 400, lugar: 'disco', premio: 1000 },
  { id: 'dinero50k', txt: 'Junta 50.000 €', hecho: () => P.dinero >= 50000, lugar: 'rastro', premio: 0 },
  { id: 'leyenda', txt: 'Conviértete en Leyenda de la noche (2.000 de fama)', hecho: () => P.fama >= 2000, lugar: 'disco', premio: 10000 },
];
