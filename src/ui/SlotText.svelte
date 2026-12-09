<script>
	// Phrase traduite dont les NOMBRES roulent (`SlotNumber`) quand ils changent (SlatShape 2026-12-08, puis le
	// kit). `t(k, vars)` : la fonction de traduction de l'outil ; dans `vars`, un nombre à faire rouler s'écrit
	// { roll: texte mis en forme, n: valeur }.
	import SlotNumber from './SlotNumber.svelte';

	let { k, vars = {}, t } = $props();
	const M = '\u0001';
	const parts = $derived.by(() => {
		const v = {};
		const rolls = [];
		for (const [name, x] of Object.entries(vars)) {
			if (x && typeof x === 'object') {
				v[name] = `${M}${rolls.length}${M}`;
				rolls.push({ s: String(x.roll), n: x.n ?? null });
			} else v[name] = x;
		}
		return String(t(k, v))
			.split(M)
			.map((str, i) => (i % 2 ? { roll: rolls[+str].s, n: rolls[+str].n } : { text: str }));
	});
</script>

{#each parts as part, i (i)}{#if part.roll != null}<SlotNumber text={part.roll} value={part.n} />{:else}{part.text}{/if}{/each}
