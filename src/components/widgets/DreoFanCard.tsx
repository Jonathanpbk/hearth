import { useRef, useState, useEffect } from "react";
import { ArrowLeftRight, ArrowUpDown, Footprints, ChevronDown, Minus, Plus, ScanLine } from "lucide-react";
import { InteractiveCard } from "../InteractiveCard";
import { useHAEntity } from "../../hooks/useHAEntity";
import { getConnection } from "../../lib/ha-connection";
import { callService, turnOn, turnOff, toggle, runScript, setFanPercentage, setFanPresetMode } from "../../lib/ha-service";
import { useEntityStore } from "../../store/useEntityStore";
import { getEntityBlockReason } from "../../lib/entity-state";
import { executeServiceAction } from "../../lib/service-action";
import {
  clampDreoCustomOscillationDelay,
  DREO_CUSTOM_OSC_DELAY_MAX,
  DREO_CUSTOM_OSC_DELAY_MIN,
  shouldStopDreoCustomOscillation,
} from "../../lib/dreo-fan";
import { EntityFallbackCard, EntityStatusBadge } from "../EntityStatus";

const FAN_ID        = "fan.living_room_fan";
const H_OSC_ID      = "switch.living_room_fan_horizontal_oscillation";
const V_OSC_ID      = "switch.living_room_fan_vertical_oscillation";
const PRESET_J      = "script.j_fan_position";
const PRESET_A      = "script.ags_fan_position";
const PRESET_TREAD  = "script.set_fan_to_treadmill_position";
const CUSTOM_OSC_ID = "input_boolean.living_room_fan_custom_oscillation";
const LEFT_ANGLE_ID = "input_number.living_room_fan_left_angle";
const RIGHT_ANGLE_ID = "input_number.living_room_fan_right_angle";
const OSC_DELAY_ID  = "input_number.living_room_fan_oscillation_delay";

function pctToLevel(pct: number): number {
  return Math.min(9, Math.max(1, Math.round(pct / 11)));
}
function levelToPct(level: number): number {
  return level * 11;
}

function OscButton({
  active, label, children, onClick, disabled,
}: {
  active: boolean; label: string; children: React.ReactNode; onClick: () => void; disabled: boolean;
}) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      disabled={disabled}
      aria-label={label}
      className={`flex-1 min-h-11 flex items-center justify-center py-2 rounded-xl border
        transition-all duration-200 active:scale-95
        ${active
          ? "bg-[#ffc174]/15 border-[#ffc174]/40 text-[#ffc174]"
          : "bg-white/[0.04] border-white/[0.08] text-white/35 hover:text-white/60"}
        disabled:cursor-not-allowed disabled:opacity-35 disabled:pointer-events-none`}
    >
      {children}
    </button>
  );
}

function PresetButton({
  label, onClick, children, disabled,
}: {
  label: string; onClick: () => void; children: React.ReactNode; disabled: boolean;
}) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      disabled={disabled}
      aria-label={label}
      className="w-11 h-11 flex items-center justify-center rounded-xl border border-white/[0.08]
        bg-white/[0.04] text-white/50 hover:text-white hover:border-white/20
        transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 disabled:pointer-events-none"
    >
      {children}
    </button>
  );
}

function NumStepper({
  label, value, min, max, step, entityId,
}: {
  label: string; value: number; min: number; max: number; step: number; entityId: string;
}) {
  const entity = useHAEntity(entityId);
  const connectionStatus = useEntityStore((state) => state.connectionStatus);
  const blockReason = getEntityBlockReason(entity, connectionStatus);

  function adjust(delta: number) {
    if (blockReason) return;
    const numValue = parseFloat(String(value));
    if (isNaN(numValue)) return;
    const next = Math.min(max, Math.max(min, numValue + delta));
    const domain = entityId.split(".")[0];
    void executeServiceAction(`Set ${label}`, () =>
      callService(getConnection(), domain, "set_value", { entity_id: entityId, value: next })
    );
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-white/[0.025] px-2 py-1">
      <span className="min-w-0 text-xs text-white/55">{label}</span>
      <div className="grid grid-cols-[2.75rem_2.25rem_2.75rem] items-center">
        <button
          onClick={(e) => { e.stopPropagation(); adjust(-step); }}
          disabled={Boolean(blockReason)}
          aria-label={`Decrease ${label}`}
          className="w-11 h-11 flex items-center justify-center rounded-lg text-white/45 hover:bg-white/[0.06] hover:text-white/80 transition-colors disabled:cursor-not-allowed disabled:opacity-35 disabled:pointer-events-none"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-9 text-center text-xs font-mono tabular-nums text-white/90">{value}</span>
        <button
          onClick={(e) => { e.stopPropagation(); adjust(step); }}
          disabled={Boolean(blockReason)}
          aria-label={`Increase ${label}`}
          className="w-11 h-11 flex items-center justify-center rounded-lg text-white/45 hover:bg-white/[0.06] hover:text-white/80 transition-colors disabled:cursor-not-allowed disabled:opacity-35 disabled:pointer-events-none"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function CustomOscButton({ fanState }: { fanState: string | undefined }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const customOsc = useHAEntity(CUSTOM_OSC_ID);
  const leftAngle  = useHAEntity(LEFT_ANGLE_ID);
  const rightAngle = useHAEntity(RIGHT_ANGLE_ID);
  const oscDelay   = useHAEntity(OSC_DELAY_ID);
  const connectionStatus = useEntityStore((state) => state.connectionStatus);
  const blockReason = getEntityBlockReason(customOsc, connectionStatus);

  const helperActive = customOsc?.state === "on";
  const fanIsOn = fanState === "on";
  const isActive = helperActive && fanIsOn;
  const leftVal  = Math.round(Number(leftAngle?.state  ?? -15));
  const rightVal = Math.round(Number(rightAngle?.state ?? 15));
  const delayVal = clampDreoCustomOscillationDelay(Number(oscDelay?.state ?? 5));

  useEffect(() => {
    if (!open) return;
    function onOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  useEffect(() => {
    if (
      !shouldStopDreoCustomOscillation({
        fanState,
        customOscillationState: customOsc?.state,
        controlsBlocked: Boolean(blockReason),
      })
    ) {
      return;
    }

    setOpen(false);
    void executeServiceAction("Stop custom oscillation because the fan is off", () =>
      turnOff(getConnection(), CUSTOM_OSC_ID)
    );
  }, [fanState, customOsc?.state, blockReason]);

  function handleStartStop(e: React.MouseEvent) {
    e.stopPropagation();
    if (blockReason || !fanIsOn) return;
    void executeServiceAction("Toggle custom oscillation", () =>
      toggle(getConnection(), CUSTOM_OSC_ID)
    );
    setOpen(false);
  }

  return (
    <div ref={ref} className="relative flex-1" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={Boolean(blockReason)}
        aria-label="Custom oscillation"
        aria-expanded={open}
        className={`w-full min-h-11 flex items-center justify-center py-2 rounded-xl border
          transition-all duration-200 active:scale-95
          ${isActive || open
            ? "bg-[#ffc174]/15 border-[#ffc174]/40 text-[#ffc174]"
            : "bg-white/[0.04] border-white/[0.08] text-white/35 hover:text-white/60"}
          disabled:cursor-not-allowed disabled:opacity-35 disabled:pointer-events-none`}
      >
        <ScanLine className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="group"
          aria-label="Custom oscillation settings"
          className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-50 w-56 rounded-xl border border-white/[0.08] shadow-xl p-3.5 flex flex-col gap-2"
          style={{ background: "#3a3a3c" }}
          onClick={(e) => e.stopPropagation()}
        >
          <NumStepper label="Left" value={leftVal} min={-60} max={60} step={1} entityId={LEFT_ANGLE_ID} />
          <NumStepper label="Right" value={rightVal} min={-60} max={60} step={1} entityId={RIGHT_ANGLE_ID} />
          <NumStepper
            label="Delay (s)"
            value={delayVal}
            min={DREO_CUSTOM_OSC_DELAY_MIN}
            max={DREO_CUSTOM_OSC_DELAY_MAX}
            step={1}
            entityId={OSC_DELAY_ID}
          />
          <button
            onClick={handleStartStop}
            disabled={Boolean(blockReason) || !fanIsOn}
            className={`w-full min-h-11 py-1.5 rounded-lg text-xs font-semibold transition-colors border
              ${isActive
                ? "bg-[#ffc174]/20 text-[#ffc174] border-[#ffc174]/30"
                : "bg-[#ffc174]/10 text-[#ffc174] border-[#ffc174]/20 hover:bg-[#ffc174]/20"
              } disabled:cursor-not-allowed disabled:opacity-35 disabled:pointer-events-none`}
          >
            {isActive ? "Stop" : "Start"}
          </button>
        </div>
      )}
    </div>
  );
}

function ModeDropdown({ modes, value, onChange, disabled }: {
  modes: string[];
  value: string;
  onChange: (mode: string) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  const label = value ? value.charAt(0).toUpperCase() + value.slice(1) : "Mode";

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        aria-label="Fan mode"
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full min-h-11 flex items-center justify-between px-3 py-1.5 rounded-xl border
          text-sm transition-colors
          ${open
            ? "bg-[#ffc174]/10 border-[#ffc174]/30 text-[#ffc174]"
            : "bg-white/[0.04] border-white/[0.08] text-white/70 hover:text-white hover:border-white/20"
          } disabled:cursor-not-allowed disabled:opacity-35 disabled:pointer-events-none`}
      >
        <span>{label}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Fan mode"
          className="absolute bottom-full mb-1.5 left-0 right-0 z-50 rounded-xl border border-white/[0.08] shadow-xl overflow-hidden"
          style={{ background: "#3a3a3c" }}
        >
          {modes.map((m) => (
            <button
              type="button"
              key={m}
              onClick={() => { onChange(m); setOpen(false); }}
              role="option"
              aria-selected={m === value}
              className={`w-full text-left px-4 py-2 text-sm transition-colors
                ${m === value
                  ? "text-[#ffc174] bg-[#ffc174]/10"
                  : "text-white/80 hover:text-white hover:bg-white/[0.08]"
                }`}
            >
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function DreoFanCard() {
  const fan  = useHAEntity(FAN_ID);
  const hOsc = useHAEntity(H_OSC_ID);
  const vOsc = useHAEntity(V_OSC_ID);
  const presetJ = useHAEntity(PRESET_J);
  const presetA = useHAEntity(PRESET_A);
  const presetTread = useHAEntity(PRESET_TREAD);
  const connectionStatus = useEntityStore((state) => state.connectionStatus);

  const levelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (levelTimer.current) clearTimeout(levelTimer.current);
    };
  }, []);

  if (!fan) {
    return (
      <EntityFallbackCard
        entityId={FAN_ID}
        titleOverride="Dreo fan"
        connectionStatus={connectionStatus}
      />
    );
  }

  const blockReason = getEntityBlockReason(fan, connectionStatus);
  const hOscBlockReason = getEntityBlockReason(hOsc, connectionStatus);
  const vOscBlockReason = getEntityBlockReason(vOsc, connectionStatus);
  const presetJBlockReason = getEntityBlockReason(presetJ, connectionStatus);
  const presetABlockReason = getEntityBlockReason(presetA, connectionStatus);
  const presetTreadBlockReason = getEntityBlockReason(presetTread, connectionStatus);
  const isOn        = fan.state === "on";
  const pct         = (fan.attributes.percentage as number | undefined) ?? 0;
  const presetMode  = (fan.attributes.preset_mode as string | undefined) ?? "";
  const presetModes = (fan.attributes.preset_modes as string[] | undefined) ?? [];
  const hOscOn      = hOsc?.state === "on";
  const vOscOn      = vOsc?.state === "on";
  const level       = pctToLevel(pct);

  function handleCardToggle() {
    if (blockReason) return;
    void executeServiceAction("Toggle Dreo fan", () =>
      isOn ? turnOff(getConnection(), FAN_ID) : turnOn(getConnection(), FAN_ID)
    );
  }

  function handleLevel(value: number) {
    if (blockReason) return;
    if (levelTimer.current) clearTimeout(levelTimer.current);
    levelTimer.current = setTimeout(() => {
      void executeServiceAction("Set Dreo fan speed", () =>
        setFanPercentage(getConnection(), FAN_ID, levelToPct(value))
      );
    }, 120);
  }

  function handleToggleOsc(entityId: string) {
    void executeServiceAction("Toggle Dreo oscillation", () =>
      toggle(getConnection(), entityId)
    );
  }

  function handlePreset(scriptId: string) {
    void executeServiceAction("Set Dreo position", () =>
      runScript(getConnection(), scriptId)
    );
  }

  function handleMode(mode: string) {
    if (blockReason) return;
    void executeServiceAction("Set Dreo mode", () =>
      setFanPresetMode(getConnection(), FAN_ID, mode)
    );
  }

  return (
    <InteractiveCard
      interactionDisabled={Boolean(blockReason)}
      onClick={blockReason ? undefined : handleCardToggle}
      aria-disabled={Boolean(blockReason)}
      className={`relative h-full flex flex-col bg-[var(--color-surface)] rounded-2xl border border-white/[0.08] overflow-hidden ${blockReason ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
    >
      <EntityStatusBadge reason={blockReason} />
      {/* Fan image — dominant visual */}
      <div className="flex items-center justify-center px-4 pt-3 min-h-0" style={{ flex: "0 0 45%" }}>
        <img
          src="/images/fan.png"
          alt="Dreo fan"
          className={`w-full h-full object-contain select-none pointer-events-none
            transition-all duration-700
            ${isOn ? "opacity-90" : "grayscale opacity-30"}`}
        />
      </div>

      {/* Controls — fill remaining height evenly */}
      <div
        className="flex flex-col px-3 pb-3 min-h-0"
        style={{ flex: "1 1 0", justifyContent: "space-between" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Speed row */}
        <div className="flex items-center justify-between">
          <p className="text-[10px] text-white/30 uppercase tracking-widest">
            Speed&ensp;·&ensp;
            <span className="text-white/60 tabular-nums">{isOn ? level : "—"}</span>
          </p>
        </div>

        {/* Speed slider */}
        <div>
          <input
            type="range"
            min={1}
            max={9}
            step={1}
            defaultValue={level}
            key={isOn ? `on-${level}` : "off"}
            disabled={!isOn || Boolean(blockReason)}
            className="disabled:pointer-events-none"
            aria-label="Fan speed"
            onInput={(e) => handleLevel(Number(e.currentTarget.value))}
          />
        </div>

        {/* Oscillation — H | Custom | V */}
        <div className="flex gap-2">
          <OscButton active={hOscOn} label="Horizontal oscillation" onClick={() => handleToggleOsc(H_OSC_ID)} disabled={Boolean(hOscBlockReason)}>
            <ArrowLeftRight className="h-4 w-4" />
          </OscButton>
          <CustomOscButton fanState={fan.state} />
          <OscButton active={vOscOn} label="Vertical oscillation" onClick={() => handleToggleOsc(V_OSC_ID)} disabled={Boolean(vOscBlockReason)}>
            <ArrowUpDown className="h-4 w-4" />
          </OscButton>
        </div>

        {/* Preset buttons — J at 1/4, A at 1/2, treadmill at 3/4 */}
        <div className="flex justify-around">
          <PresetButton label="J position" onClick={() => handlePreset(PRESET_J)} disabled={Boolean(presetJBlockReason)}>
            <span className="text-sm font-bold">J</span>
          </PresetButton>
          <PresetButton label="A position" onClick={() => handlePreset(PRESET_A)} disabled={Boolean(presetABlockReason)}>
            <span className="text-sm font-bold">A</span>
          </PresetButton>
          <PresetButton label="Treadmill position" onClick={() => handlePreset(PRESET_TREAD)} disabled={Boolean(presetTreadBlockReason)}>
            <Footprints className="h-4 w-4" />
          </PresetButton>
        </div>

        {/* Mode dropdown */}
        {presetModes.length > 0 && (
          <ModeDropdown
            modes={presetModes}
            value={presetMode}
            onChange={handleMode}
            disabled={Boolean(blockReason)}
          />
        )}
      </div>
    </InteractiveCard>
  );
}
