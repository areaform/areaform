import type { Vec2 } from '@areaform/core';
import { groupsFor, objectType, type ObjectGroup, type ObjectType } from '@areaform/objects';
import { useRef, useState } from 'react';
import { formatLength, formatSize } from '../interaction/units.ts';
import { objectTypeDescription, objectTypeName, useI18n } from './i18n.ts';
import { useUnits } from './LengthInput.tsx';
import { useObjectPicture } from './objectPictures.ts';

/** How far, CSS pixels, a card must be dragged before it is a drag rather than a click. */
const DRAG_START = 4;

/** What a card does with the plan while it is dragged. */
interface CardDrag {
    /** A card dragged over the plan at `point`, or off it (null). */
    onDrag: (type: string, point: Vec2 | null) => void;
    /** A dragged card let go over the plan at `point`, or off it or cancelled (null). */
    onDrop: (type: string, point: Vec2 | null) => void;
    /** The plan point under a pointer at client coordinates; null when it is not over the plan. */
    toPlan: (clientX: number, clientY: number) => Vec2 | null;
}

/**
 * The Object tool's catalogue (ADR-0040): cards showing each Type as it looks in 3D, in groups by
 * what it is, those suiting this Space Kind first and open. A click picks a Type to place it with
 * each click on the plan (again, or Esc, stops); a card dragged onto the plan places one there.
 * Below the cards, the Type hovered or picked, with what it is for.
 */
export function CataloguePanel({
    kind,
    picked,
    onPick,
    ...drag
}: {
    /** The Space Kind, whose groups come first and open. */
    kind: string;
    /** The id of the Type being placed, shown pressed; null when none is. */
    picked: string | null;
    /** Picks a Type to place, or null to stop placing. */
    onPick: (type: string | null) => void;
} & CardDrag) {
    const i18n = useI18n();
    const groups = groupsFor(kind);
    const [open, setOpen] = useState<ReadonlySet<ObjectGroup>>(
        () => new Set(groups.filter((g) => g.suited).map((g) => g.group)),
    );
    const [hovered, setHovered] = useState<string | null>(null);
    const toggle = (group: ObjectGroup) =>
        setOpen((now) => {
            const next = new Set(now);
            if (!next.delete(group)) next.add(group);
            return next;
        });
    const shown = objectType(hovered ?? picked ?? '');
    return (
        <>
            <p className="af-muted">{i18n.t(picked ? 'catalogue.placing' : 'catalogue.hint')}</p>
            {groups.map(({ group, types }) => {
                const isOpen = open.has(group);
                return (
                    <div key={group} className="af-catalogue-group">
                        <button
                            type="button"
                            className="af-catalogue-heading"
                            aria-expanded={isOpen}
                            onClick={() => toggle(group)}
                        >
                            <span>{i18n.t(`catalogue.group.${group}`)}</span>
                            <span className="af-catalogue-count">{types.length}</span>
                            <svg
                                className="af-catalogue-chevron"
                                viewBox="0 0 16 16"
                                aria-hidden="true"
                            >
                                <path d="M4 6l4 4 4-4" />
                            </svg>
                        </button>
                        {/* Only an open group's cards exist, so only their pictures are drawn. */}
                        {isOpen && (
                            <ul className="af-catalogue">
                                {types.map((type) => (
                                    <li
                                        key={type.id}
                                        onPointerEnter={() => setHovered(type.id)}
                                        onPointerLeave={() => setHovered(null)}
                                    >
                                        <CatalogueCard
                                            type={type}
                                            picked={picked === type.id}
                                            onClick={() =>
                                                onPick(picked === type.id ? null : type.id)
                                            }
                                            {...drag}
                                        />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                );
            })}
            {shown && <TypeDetails type={shown} />}
        </>
    );
}

function CatalogueCard({
    type,
    picked,
    onClick,
    onDrag,
    onDrop,
    toPlan,
}: { type: ObjectType; picked: boolean; onClick: () => void } & CardDrag) {
    const i18n = useI18n();
    const units = useUnits();
    const [width, depth] = type.footprint;
    const name = objectTypeName(type, i18n);
    /** Where the press began, and whether it has become a drag; null when not pressed. */
    const press = useRef<{ x: number; y: number; dragging: boolean } | null>(null);
    /** A drag just ended: the click the browser sends after it picks nothing. */
    const dragged = useRef(false);
    const [dragging, setDragging] = useState(false);

    const end = (point: Vec2 | null) => {
        if (press.current?.dragging) {
            onDrop(type.id, point);
            dragged.current = true;
        }
        press.current = null;
        setDragging(false);
    };
    return (
        <button
            title={name}
            type="button"
            className="af-catalogue-card"
            aria-pressed={picked}
            data-dragging={dragging || undefined}
            onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                press.current = { x: e.clientX, y: e.clientY, dragging: false };
                dragged.current = false;
            }}
            onPointerMove={(e) => {
                const at = press.current;
                if (!at) return;
                if (!at.dragging) {
                    if (Math.hypot(e.clientX - at.x, e.clientY - at.y) < DRAG_START) return;
                    at.dragging = true;
                    setDragging(true);
                }
                onDrag(type.id, toPlan(e.clientX, e.clientY));
            }}
            onPointerUp={(e) => {
                if (press.current?.dragging) end(toPlan(e.clientX, e.clientY));
                else press.current = null; // a click: onClick picks it
            }}
            onPointerCancel={() => end(null)}
            onClick={() => {
                if (dragged.current) {
                    dragged.current = false;
                    return;
                }
                onClick();
            }}
            onKeyDown={(e) => {
                if (e.key === 'Escape' && press.current?.dragging) {
                    e.stopPropagation();
                    end(null);
                }
            }}
        >
            <Picture type={type} />
            <span className="af-catalogue-name">{name}</span>
            <span className="af-catalogue-size">{formatSize(width, depth, units, i18n)}</span>
        </button>
    );
}

/** The Type hovered or picked: a bigger picture, its size and height, what it is for. */
function TypeDetails({ type }: { type: ObjectType }) {
    const i18n = useI18n();
    const units = useUnits();
    const [width, depth] = type.footprint;
    return (
        <section className="af-catalogue-details">
            <Picture type={type} />
            <h3>{objectTypeName(type, i18n)}</h3>
            <p className="af-muted">
                {formatSize(width, depth, units, i18n)} ·{' '}
                <span className="af-nowrap">
                    {i18n.t('catalogue.height', { height: formatLength(type.height, units, i18n) })}
                </span>
            </p>
            <p className="af-catalogue-about">{objectTypeDescription(type, i18n)}</p>
        </section>
    );
}

/** The Type as it looks in 3D; its footprint on the plan until the picture is drawn. */
export function Picture({ type }: { type: ObjectType }) {
    const url = useObjectPicture(type.id);
    const [width, depth] = type.footprint;
    return (
        <span className="af-catalogue-picture">
            {url ? (
                <img src={url} alt="" draggable={false} />
            ) : (
                <Footprint
                    width={width}
                    depth={depth}
                    // A plant in a pot is round; a long planter keeps its trough's shape.
                    round={
                        type.plant === true &&
                        Math.max(width, depth) <= 1.5 * Math.min(width, depth)
                    }
                />
            )}
        </span>
    );
}

/** The footprint as seen on the plan, to scale against the largest side, its front at the bottom. */
function Footprint({ width, depth, round }: { width: number; depth: number; round: boolean }) {
    const scale = 20 / Math.max(width, depth, 1.2);
    const [w, d] = [width * scale, depth * scale];
    const [x, y] = [12 - w / 2, 12 - d / 2];
    return (
        <svg className="af-catalogue-footprint" viewBox="0 0 24 24" aria-hidden="true">
            {round ? (
                <ellipse cx={12} cy={12} rx={w / 2} ry={d / 2} />
            ) : (
                <>
                    <rect x={x} y={y} width={w} height={d} />
                    <line x1={x} y1={y + d - 1} x2={x + w} y2={y + d - 1} className="af-front" />
                </>
            )}
        </svg>
    );
}
