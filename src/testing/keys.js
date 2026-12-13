/**
 * Pour les TESTS des outils (Node seulement) : les clés de texte que demandent les écrans du kit. Un écran du kit ne
 * contient aucun texte (`t(clé)`) ; une clé absente du dictionnaire de l'outil s'affiche telle quelle à l'écran.
 *
 *   for (const k of textKeys('NestSheets', 'StockPanel')) assert.ok(dico[k]);
 *
 * Ne voit que les clés écrites en entier ; celles composées (`stk.use.${v}`, `proc.${p}`) sont dans le CHANGELOG.
 * Origine : kit 0.12.0.
 */
import { readFileSync } from 'node:fs';

const DIRS = { GcodeSim: 'sim' };

export function textKeys(...names) {
	const out = new Set();
	for (const n of names) {
		const src = readFileSync(new URL(`../${DIRS[n] ?? 'ui'}/${n}.svelte`, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
		for (const m of src.matchAll(/(?<![\w.])t\('([\w.]+)'|\bk="([\w.]+)"/g)) out.add(m[1] ?? m[2]);
	}
	return [...out];
}
