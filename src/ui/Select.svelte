<script>
	// Liste déroulante MAISON (SlatShape 2026-11-24, puis le kit : « quand on a une liste déroulante, je ne veux pas un
	// input natif mais un truc avec NOTRE ui »). Un bouton (valeur + chevron) ; le menu s'ouvre en
	// `pop` depuis le bouton, en position FIXE (jamais coupé par un panneau qui défile), vers le
	// haut s'il manque de place. Clavier : ↑ ↓ Entrée Espace Échap Tab, première lettre.
	// `options` : [{ value, label, hint?, swatch?, disabled? }].
	import { ChevronDown, Check } from 'lucide-svelte';
	import { pop } from './motion.js';
	import { portal } from './portal.js';

	let { value = $bindable(), options = [], label = '', size = 'md', disabled = false, placeholder = '', onchange = () => {} } = $props();

	let open = $state(false);
	let hi = $state(-1);
	let btn = $state(null);
	let menu = $state(null);
	let place = $state({ top: 0, left: 0, width: 160, up: false, maxH: 280 });
	const cur = $derived(options.find((o) => o.value === value) ?? null);
	const pid = $props.id();
	const uid = `sel-${pid}`;

	function show() {
		if (disabled) return;
		const r = btn.getBoundingClientRect();
		const below = innerHeight - r.bottom - 8;
		const above = r.top - 8;
		const need = Math.min(280, options.length * 32 + 8);
		const up = below < need && above > below;
		place = { top: up ? r.top - 4 : r.bottom + 4, left: r.left, width: Math.max(r.width, 160), up, maxH: Math.max(120, Math.min(280, up ? above : below)) };
		hi = Math.max(0, options.findIndex((o) => o.value === value));
		open = true;
	}
	function hide(focus = true) {
		open = false;
		if (focus) btn?.focus();
	}
	function choose(o) {
		if (!o || o.disabled) return;
		if (o.value !== value) {
			value = o.value;
			onchange(o.value);
		}
		hide();
	}
	function move(d) {
		const n = options.length;
		if (!n) return;
		let i = hi;
		for (let k = 0; k < n; k++) {
			i = (i + d + n) % n;
			if (!options[i].disabled) break;
		}
		hi = i;
		menu?.querySelectorAll('[role="option"]')[i]?.scrollIntoView({ block: 'nearest' });
	}
	function onKey(e) {
		if (!open) {
			if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
				e.preventDefault();
				show();
			}
			return;
		}
		if (e.key === 'ArrowDown') move(1);
		else if (e.key === 'ArrowUp') move(-1);
		else if (e.key === 'Enter' || e.key === ' ') choose(options[hi]);
		else if (e.key === 'Escape') hide();
		else if (e.key === 'Tab') return hide(false);
		else if (e.key.length === 1) {
			// première lettre : saute à l'option suivante qui commence par elle
			const k = e.key.toLowerCase();
			const n = options.length;
			for (let s = 1; s <= n; s++) {
				const i = (hi + s) % n;
				if (String(options[i].label).toLowerCase().startsWith(k)) {
					hi = i;
					break;
				}
			}
		} else return;
		e.preventDefault();
	}
	// clic ailleurs, défilement, redimensionnement : on ferme
	function outside(e) {
		if (open && !btn?.contains(e.target) && !menu?.contains(e.target)) hide(false);
	}
	function onScroll(e) {
		if (open && !menu?.contains(e.target)) hide(false);
	}
</script>

<svelte:window onpointerdown={outside} onresize={() => open && hide(false)} onscrollcapture={onScroll} />

<button
	type="button"
	class="sel {size}"
	class:open
	{disabled}
	bind:this={btn}
	aria-label={label ? `${cur?.label ?? placeholder} · ${label}` : undefined}
	aria-haspopup="listbox"
	aria-expanded={open}
	aria-controls={uid}
	onclick={() => (open ? hide() : show())}
	onkeydown={onKey}
>
	{#if cur?.swatch}<span class="sw" style:background={cur.swatch}></span>{/if}
	<span class="v" class:ph={!cur}>{cur?.label ?? placeholder}</span>
	<ChevronDown size={13} />
</button>

{#if open}
	<!-- sorti à la racine (`portal`) : dans la vue 3D (conteneur de requêtes), le menu fixe se plaçait ailleurs -->
	<div
		use:portal
		class="menu"
		class:up={place.up}
		bind:this={menu}
		id={uid}
		role="listbox"
		tabindex="-1"
		aria-label={label || undefined}
		style:top={`${place.top}px`}
		style:left={`${place.left}px`}
		style:min-width={`${place.width}px`}
		style:max-height={`${place.maxH}px`}
		transition:pop={{ y: place.up ? 6 : -6, start: 0.96, duration: 150, origin: place.up ? 'bottom left' : 'top left', base: place.up ? 'translateY(-100%)' : '' }}
	>
		{#each options as o, i (o.value)}
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<div role="option" tabindex="-1" aria-selected={o.value === value} aria-disabled={o.disabled || undefined} class="opt" class:hi={i === hi} class:on={o.value === value} class:dis={o.disabled} onpointerenter={() => (hi = i)} onclick={() => choose(o)}>
				{#if o.swatch}<span class="sw" style:background={o.swatch}></span>{/if}
				<span class="ol">{o.label}{#if o.hint}<em>{o.hint}</em>{/if}</span>
				{#if o.value === value}<Check size={13} />{/if}
			</div>
		{/each}
	</div>
{/if}

<style>
	.sel {
		display: flex;
		align-items: center;
		gap: 6px;
		width: 100%;
		min-width: 0;
		height: 28px;
		padding: 0 7px 0 8px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface-2);
		color: var(--kit-ink);
		border-radius: var(--kit-radius);
		font: 500 12px/1 var(--kit-sans);
		cursor: pointer;
		text-align: left;
		transition: border-color 0.15s;
	}
	.sel.sm {
		height: 26px;
		font-size: 11.5px;
	}
	.sel:hover:not(:disabled),
	.sel.open {
		border-color: var(--kit-faint);
	}
	.sel:focus-visible {
		outline: none;
		border-color: var(--kit-accent);
		box-shadow: 0 0 0 2px var(--kit-accent-soft);
	}
	.sel:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.sel :global(svg) {
		flex: none;
		color: var(--kit-muted);
		transition: transform 0.18s;
	}
	.sel.open :global(svg) {
		transform: rotate(180deg);
	}
	.v {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.v.ph {
		color: var(--kit-faint);
	}
	.sw {
		flex: none;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		border: 1px solid var(--kit-border-2);
	}
	.menu {
		position: fixed;
		z-index: 200;
		overflow-y: auto;
		padding: 4px;
		border: 1px solid var(--kit-border-2);
		background: var(--kit-surface);
		border-radius: 8px;
		box-shadow: var(--kit-shadow);
	}
	.menu.up {
		transform: translateY(-100%);
	}
	.opt {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 30px;
		padding: 0 8px;
		border-radius: 5px;
		font: 500 12.5px var(--kit-sans);
		color: var(--kit-ink-2);
		cursor: pointer;
	}
	.opt.hi {
		background: var(--kit-surface-2);
		color: var(--kit-ink);
	}
	.opt.on {
		color: var(--kit-ink);
	}
	.opt.dis {
		opacity: 0.4;
		cursor: default;
	}
	.opt :global(svg) {
		flex: none;
		color: var(--kit-accent);
	}
	.ol {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		padding: 5px 0;
	}
	.ol em {
		font-style: normal;
		font-size: 11px;
		color: var(--kit-muted);
	}
</style>
