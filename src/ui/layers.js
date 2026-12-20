// Pile des fenêtres ouvertes du kit (`Modal`, `Window`), 2026-12-20 : la fenêtre Pro de Blondel s'ouvre PAR-DESSUS la
// fenêtre Exporter, et Échap fermait les deux d'un coup (chacune écoute `window`, sans savoir qui est au-dessus).
// Désormais Échap ne ferme que la fenêtre du dessus.
//
// L'ordre des écouteurs sur `window` est celui du montage des composants, pas celui de l'ouverture : la fenêtre du
// dessous peut entendre Échap la première. D'où les deux conditions de `escapes` :
//  - `top` : la fenêtre du dessous ne réagit pas tant qu'une autre est au-dessus ;
//  - `!defaultPrevented` : celle du dessus a fermé (et appelé `preventDefault`) ; entre deux écouteurs, le navigateur
//    vide les microtâches, Svelte retire alors la fenêtre fermée de la pile et celle du dessous redevient `top` - sans
//    cette garde, elle se fermerait dans la foulée.
// Pur (aucune rune) : testé par `node --test`.

const stack = [];

/** Un calque : `raise()` à l'ouverture, `drop()` à la fermeture, `top` = il est au-dessus de tous. */
export function layer() {
	const id = {};
	const drop = () => {
		const i = stack.indexOf(id);
		if (i >= 0) stack.splice(i, 1);
	};
	return {
		raise() {
			drop();
			stack.push(id);
		},
		drop,
		get top() {
			return stack[stack.length - 1] === id;
		}
	};
}

/** Cette touche doit fermer ce calque : Échap, pas déjà prise par un autre, et le calque est au-dessus. */
export const escapes = (e, l) => e.key === 'Escape' && !e.defaultPrevented && l.top;
