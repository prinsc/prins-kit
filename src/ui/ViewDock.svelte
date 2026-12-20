<script>
	// Barre des vues d'un éditeur : en bas, au centre. De part et d'autre, HORS de son cadre, un petit bouton affiche ou
	// cache le panneau de gauche et celui de droite. À droite des onglets : l'œil (« la montrer ») et la pièce choisie
	// (clic = ne plus choisir). Trop étroit : les icônes seules. Origine : SlatShape (2026-11-16, boutons des panneaux
	// 2026-11-19) ; kit 0.13.0.
	// Vues à plusieurs outils (kit 0.16.0, SlatShape 2026-12-20 : « quand la souris passe au-dessus de Plaques, deux petites
	// bulles qui s'ouvrent au-dessus de l'onglet : on clique directement sur lamelle ou sur végétal ; juste deux petites
	// icônes ») : `subs` d'une vue = des bulles rondes, l'icône seule (le nom en infobulle), qui SORTENT de l'onglet (elles
	// partent de son milieu, montent et s'écartent en ressort) et y rentrent ; au survol (souris), au clic (doigt) ou par ↑
	// (clavier). L'onglet, lui, ne change pas.
	import { onDestroy, tick } from 'svelte';
	import { backOut, cubicIn } from 'svelte/easing';
	import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Eye, X } from 'lucide-svelte';
	import { tooltip } from '../tooltip.js';
	import { motionMs } from './motion.js';
	import { centerIn } from './fit.js';

	/**
	 * `views` : [{ id, label, icon, tip?, subs?, sub? }] ; `view` : l'id affiché ; `label` : nom de la barre (lecteurs d'écran).
	 * `subs` : [{ id, label, icon }], les outils de cette vue (à partir de deux) ; `sub` : celui qu'elle montre ;
	 * `onsub(view, sub)` : outil choisi (la vue est déjà affichée).
	 * `left`, `right` : panneau affiché ou non (non liés = pas de bouton de ce côté) ; `panels={false}` : aucun des deux
	 * (panneaux empilés sur petit écran). `texts` : { leftClose, leftOpen, rightClose, rightOpen }.
	 * `picked` : { label, tip, clear(), show?(), showTip? } ou null.
	 * `bottom` : px au-dessus du bas de la vue ; `reserve` : px gardés libres à droite (un cadran dans le coin) : la
	 * barre reste centrée tant qu'elle peut, puis glisse vers la gauche. `mark(v)` : marque après un onglet (Pro).
	 * Le reste (`data-tour`…) va sur la barre.
	 */
	let { views = [], view = $bindable(), label = '', left = $bindable(null), right = $bindable(null), panels = true, texts = {}, picked = null, bottom = 10, reserve = 0, mark = null, onsub = null, ...rest } = $props();

	const leftTip = $derived(left ? texts.leftClose : texts.leftOpen);
	const rightTip = $derived(right ? texts.rightClose : texts.rightOpen);

	// --- outils d'une vue : les pastilles au-dessus de son onglet -------------------------------------------------
	const many = (v) => (v.subs?.length ?? 0) > 1;
	let dock = $state();
	let openId = $state(null);
	let at = $state(0); // milieu de l'onglet, en px depuis la gauche de `.vdock`
	let timer = 0;
	const opened = $derived(views.find((v) => v.id === openId && many(v)) ?? null);
	const tabOf = (id) => dock?.querySelector(`[data-view="${CSS.escape(id)}"]`);

	function show(v) {
		clearTimeout(timer);
		const tab = many(v) && openId !== v.id && tabOf(v.id);
		if (!tab) return;
		const r = tab.getBoundingClientRect();
		at = r.left + r.width / 2 - dock.getBoundingClientRect().left;
		openId = v.id;
	}
	function hide() {
		clearTimeout(timer);
		openId = null;
	}
	// souris : un court délai à l'ouverture (on ne fait que passer) et à la fermeture (le vide entre l'onglet et les pastilles)
	function over(e, v) {
		if (e.pointerType === 'touch') return;
		clearTimeout(timer);
		if (v && openId !== v.id) timer = setTimeout(() => show(v), 80);
	}
	function out(e) {
		if (e.pointerType === 'touch') return;
		clearTimeout(timer);
		timer = setTimeout(hide, 240);
	}
	function go(v) {
		view = v.id;
		if (many(v)) show(v);
		else hide();
	}
	function pickSub(v, s) {
		const back = dock?.querySelector('.subs')?.contains(document.activeElement);
		view = v.id;
		onsub?.(v.id, s.id);
		if (back) tabOf(v.id)?.focus({ preventScroll: true });
		hide();
	}
	async function tabKey(e, v) {
		if (e.key !== 'ArrowUp' || !many(v)) return;
		e.preventDefault();
		show(v);
		await tick();
		const items = [...dock.querySelectorAll('.subs button')];
		(items.find((b) => b.getAttribute('aria-checked') === 'true') ?? items[0])?.focus({ preventScroll: true });
	}
	function subKey(e) {
		const items = [...e.currentTarget.querySelectorAll('button')];
		const i = items.indexOf(document.activeElement);
		const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
		if (!d || i < 0) return;
		e.preventDefault();
		items[(i + d + items.length) % items.length].focus({ preventScroll: true });
	}
	// les bulles restent dans la vue
	function place(node) {
		const r = dock.getBoundingClientRect();
		const box = dock.parentElement.getBoundingClientRect();
		at = centerIn(r.left + at, node.offsetWidth, box.left, box.right) - r.left;
	}
	// une bulle sort de l'onglet : elle part du milieu du groupe (= l'onglet), monte et s'écarte à sa place en ressort,
	// l'une après l'autre ; elle y rentre plus vite. L'écart est lu dans le DOM (jamais dans des paramètres réactifs :
	// à la sortie, la vue ouverte est déjà retombée à null).
	function bubble(node, { enter = true } = {}) {
		const box = node.parentElement;
		const dx = box.offsetWidth / 2 - (node.offsetLeft + node.offsetWidth / 2);
		const i = [...box.children].indexOf(node);
		return {
			delay: enter ? motionMs(i * 45) : 0,
			duration: motionMs(enter ? 320 : 140),
			easing: enter ? backOut : cubicIn,
			css: (t, u) => `opacity:${Math.min(1, t * 1.8).toFixed(3)};transform:translate(${(u * dx).toFixed(2)}px,${(u * 18).toFixed(2)}px) scale(${(0.3 + 0.7 * t).toFixed(4)})`
		};
	}
	// ouvertes : Échap et un clic ailleurs les ferment (Échap ne va pas plus loin : l'outil s'en sert aussi)
	$effect(() => {
		if (!opened) return;
		const key = (e) => {
			if (e.key !== 'Escape') return;
			e.preventDefault();
			e.stopPropagation();
			if (dock?.querySelector('.subs')?.contains(document.activeElement)) tabOf(openId)?.focus({ preventScroll: true });
			hide();
		};
		const down = (e) => !dock?.contains(e.target) && hide();
		addEventListener('keydown', key, true);
		addEventListener('pointerdown', down, true);
		return () => {
			removeEventListener('keydown', key, true);
			removeEventListener('pointerdown', down, true);
		};
	});
	onDestroy(() => clearTimeout(timer));
</script>

<div class="kit-dock" class:many={views.length > 4} style:bottom={`${bottom}px`} style:--reserve={`${reserve}px`}>
	<div class="vdock" bind:this={dock} {...rest}>
		{#if panels && left != null}
			<button type="button" class="side" data-panel="left" aria-expanded={left} aria-label={leftTip} use:tooltip={leftTip} onclick={() => (left = !left)}>
				{#if left}<PanelLeftClose size={13} />{:else}<PanelLeftOpen size={13} />{/if}
			</button>
		{/if}
		<div class="vtabs" role="tablist" tabindex="-1" aria-label={label}>
			{#each views as v (v.id)}
				<button
					type="button"
					role="tab"
					data-view={v.id}
					aria-selected={view === v.id}
					aria-haspopup={many(v) ? 'menu' : undefined}
					aria-expanded={many(v) ? openId === v.id : undefined}
					class:on={view === v.id}
					aria-label={v.label}
					use:tooltip={v.tip ?? ''}
					onclick={() => go(v)}
					onkeydown={(e) => tabKey(e, v)}
					onpointerenter={(e) => many(v) && over(e, v)}
					onpointerleave={(e) => many(v) && out(e)}
				>
					<v.icon size={13} /><span class="txt">{v.label}</span>{@render mark?.(v)}
				</button>
			{/each}
			{#if picked}
				<span class="picked">
					{#if picked.show}
						<button type="button" class="eye" aria-label={picked.showTip} use:tooltip={picked.showTip} onclick={() => picked.show()}><Eye size={13} /></button>
					{/if}
					<button type="button" class="chip" aria-label={picked.tip} use:tooltip={picked.tip} onclick={() => picked.clear()}><b>{picked.label}</b><X size={12} /></button>
				</span>
			{/if}
		</div>
		{#if panels && right != null}
			<button type="button" class="side" data-panel="right" aria-expanded={right} aria-label={rightTip} use:tooltip={rightTip} onclick={() => (right = !right)}>
				{#if right}<PanelRightClose size={13} />{:else}<PanelRightOpen size={13} />{/if}
			</button>
		{/if}
		{#if opened}
			<div
				class="subs"
				role="menu"
				tabindex="-1"
				aria-label={opened.label}
				style:left={`${at}px`}
				use:place
				onpointerenter={(e) => over(e, null)}
				onpointerleave={out}
				onkeydown={subKey}
				onfocusout={(e) => e.relatedTarget && !dock.contains(e.relatedTarget) && hide()}
			>
				{#each opened.subs as s (s.id)}
					{@const on = view === opened.id && opened.sub === s.id}
					<button
						type="button"
						role="menuitemradio"
						aria-checked={on}
						aria-label={s.label}
						class:on
						use:tooltip={s.label}
						onclick={() => pickSub(opened, s)}
						in:bubble|global
						out:bubble|global={{ enter: false }}
					><s.icon size={15} /></button>
				{/each}
			</div>
		{/if}
	</div>
</div>

<style>
	.kit-dock {
		position: absolute;
		left: 0;
		right: 0;
		z-index: 7;
		display: grid;
		/* centrée ; la colonne de droite ne descend pas sous la place réservée */
		grid-template-columns: minmax(10px, 1fr) auto minmax(max(10px, var(--reserve)), 1fr);
		container-type: inline-size;
		pointer-events: none;
	}
	.vdock {
		position: relative;
		grid-column: 2;
		display: flex;
		align-items: center;
		gap: 8px;
		pointer-events: auto;
	}
	.side {
		display: grid;
		place-items: center;
		flex: none;
		width: 26px;
		height: 26px;
		padding: 0;
		border: 1px solid var(--kit-border-2);
		background: color-mix(in srgb, var(--kit-surface) 92%, transparent);
		color: var(--kit-muted);
		border-radius: var(--kit-radius);
		box-shadow: var(--kit-shadow);
		backdrop-filter: blur(8px);
		cursor: pointer;
	}
	.side:hover {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
	}
	/* outils d'une vue : des bulles rondes au-dessus de l'onglet, l'icône seule */
	.subs {
		position: absolute;
		bottom: calc(100% + 8px);
		display: flex;
		gap: 8px;
		transform: translateX(-50%);
		outline: none;
	}
	/* le vide entre l'onglet et les pastilles : la souris le traverse sans les fermer */
	.subs::after {
		content: '';
		position: absolute;
		inset: 100% 0 -10px;
	}
	/* `scale` et non `transform` au survol : l'entrée et la sortie animent `transform` */
	.subs button {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		padding: 0;
		border: 1px solid var(--kit-border-2);
		border-radius: 50%;
		background: color-mix(in srgb, var(--kit-surface) 94%, transparent);
		color: var(--kit-muted);
		box-shadow: var(--kit-shadow);
		backdrop-filter: blur(8px);
		cursor: pointer;
		transition:
			scale 160ms ease,
			color 120ms ease,
			border-color 120ms ease;
	}
	.subs button:hover {
		color: var(--kit-ink);
		border-color: var(--kit-faint);
		scale: 1.1;
	}
	.subs button.on {
		color: var(--kit-accent);
		border-color: var(--kit-accent-line);
	}
	.vtabs {
		display: flex;
		gap: 2px;
		padding: 3px;
		border: 1px solid var(--kit-border-2);
		background: color-mix(in srgb, var(--kit-surface) 92%, transparent);
		border-radius: calc(var(--kit-radius) + 2px);
		box-shadow: var(--kit-shadow);
		backdrop-filter: blur(8px);
		outline: none;
	}
	.vtabs button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 30px;
		padding: 0 12px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--kit-muted);
		font: 500 12.5px/1 var(--kit-sans);
		border-radius: var(--kit-radius);
		cursor: pointer;
		white-space: nowrap;
	}
	.vtabs button:hover {
		color: var(--kit-ink);
	}
	.vtabs button.on {
		background: var(--kit-surface-3);
		border-color: var(--kit-border-2);
		color: var(--kit-ink);
	}
	.side:focus-visible,
	.subs button:focus-visible,
	.vtabs button:focus-visible {
		outline: 2px solid var(--kit-accent);
		outline-offset: 1px;
	}
	/* la pièce choisie + son œil : collés, discrets */
	.picked {
		display: inline-flex;
		align-items: center;
		gap: 1px;
		margin-left: 4px;
	}
	.vtabs .chip {
		padding: 0 8px;
		border-color: var(--kit-accent-line);
		background: var(--kit-accent-soft);
		color: var(--kit-ink);
	}
	.chip b {
		font: 500 11.5px var(--kit-mono);
	}
	.vtabs .eye {
		width: 28px;
		padding: 0;
		justify-content: center;
	}
	.vtabs .eye:hover {
		background: var(--kit-accent-soft);
		border-color: var(--kit-accent-line);
	}
	@container (max-width: 620px) {
		.txt {
			display: none;
		}
		.vtabs button {
			padding: 0 10px;
		}
	}
	@container (max-width: 780px) {
		.many .txt {
			display: none;
		}
		.many .vtabs button {
			padding: 0 10px;
		}
	}
	@container (max-width: 420px) {
		.vdock {
			gap: 4px;
		}
		.vtabs button,
		.many .vtabs button {
			padding: 0 7px;
		}
	}
</style>
