import { design, type Design } from '../../../../arena-engine/src/design';

// No WebGL contexts or image downloads for catalog cards and low-power previews.
export function Illustration(props: Design & { hull?: string; led?: string; focus?: string }) {
  const d = design(props),
    accent = props.led || d.accent,
    dark = '#18253b',
    metal = '#a8bed1';
  const focus = props.focus;
  const rotor = (i: number) => (
    <g>
      {d.guard && (
        <circle
          r="49"
          fill="none"
          stroke={metal}
          strokeWidth={d.guard === 'CAGE' ? 7 : 3}
          strokeDasharray={d.guard === 'LITE' ? '154 154' : undefined}
        />
      )}
      {d.guard === 'CAGE' && <path d="M-48 0H48M0 -48V48" stroke={metal} strokeWidth="3" />}
      <circle
        cy="5"
        r={d.motor === 'LIFT' ? 23 : d.motor === 'ECO' ? 12 : 17}
        fill={dark}
        stroke={d.motor === 'SPORT' ? 'orange' : accent}
        strokeWidth="3"
      />
      {focus !== 'MOTOR' &&
        Array.from({ length: d.blades }, (_, j) => (
          <g key={j} transform={'rotate(' + (i * 49 + (360 * j) / d.blades) + ')'}>
            <ellipse
              cy="-23"
              rx={d.bladeWidth * 64}
              ry="23"
              fill={d.prop === 'CARBON' ? '#71879d' : d.prop === 'BI' ? accent : '#d4e3ef'}
            />
            <path d="M-4 -39h8" stroke={accent} strokeWidth="4" />
          </g>
        ))}
      <circle r="9" fill={dark} stroke={metal} strokeWidth="2" />
      <circle r="4" fill={accent} />
    </g>
  );
  const camera = (
    <g>
      <rect x="-28" y="-17" width="56" height="34" rx={d.cam === 'PANO' ? 17 : 5} fill={metal} />
      {d.cam === 'ZOOM' && <rect x="-15" width="30" height="27" fill={dark} stroke={metal} />}
      {(d.cam === '8K' ? [-13, 13] : [0]).map((x) => (
        <g key={x} transform={'translate(' + x + ' ' + (d.cam === 'ZOOM' ? 25 : 0) + ')'}>
          <circle r={d.cam === 'PANO' ? 18 : 12} fill={dark} />
          <circle r="8" fill="#1879ae" />
          <circle cx="-2" cy="-2" r="4" fill="#86f6ff" />
        </g>
      ))}
    </g>
  );
  const battery = (
    <g>
      {Array.from({ length: d.cells }, (_, i) => (
        <g key={i} transform={'translate(' + (i - (d.cells - 1) / 2) * 17 + ' 0)'}>
          <rect x="-8" y="-30" width="16" height="60" rx="3" fill={dark} stroke={metal} />
          <path d="M0 -24V24" stroke={d.bat === '6S' ? 'orange' : accent} strokeWidth="9" />
        </g>
      ))}
      <rect x={-9 * d.cells} y="-5" width={18 * d.cells} height="10" fill={metal} />
    </g>
  );
  const light =
    d.light === 'RING' ? (
      <circle r="32" fill="none" stroke={accent} strokeWidth="5" />
    ) : (
      <path
        d={d.light === 'DUAL' ? 'M-23 -29V29M23 -29V29' : 'M-30 0H30'}
        stroke={accent}
        strokeWidth="6"
      />
    );
  const whole = (
    <g transform="scale(.94 .74) rotate(-18)">
      {d.rotors.map(([x, y], i) => (
        <g key={i}>
          <line
            x1="0"
            y1={d.fold || d.wide ? Math.sign(y) * 28 : 0}
            x2={100 * x}
            y2={100 * y}
            stroke={metal}
            strokeWidth={d.wide ? 20 : 13}
          />
          <line
            y1={d.fold || d.wide ? Math.sign(y) * 28 : 0}
            x2={100 * x}
            y2={100 * y}
            stroke={props.parts?.FRAME ? accent : dark}
            strokeWidth="4"
          />
          <g transform={'translate(' + 100 * x + ' ' + 100 * y + ')'}>
            {focus === 'FRAME' ? <circle r="13" fill={dark} stroke={accent} strokeWidth="4" /> : rotor(i)}
          </g>
        </g>
      ))}
      <g transform={'scale(' + d.w + ' ' + d.z + ')'}>
        <rect
          x="-100"
          y="-95"
          width="200"
          height="205"
          rx={d.lite ? 99 : 32}
          fill={dark}
          stroke={accent}
          strokeWidth="5"
        />
        <path
          d={d.sport ? 'M0 105L-99 -45L0 -100L99 -45Z' : 'M-95 -48L-54 -98H54L95 -48V55L50 94H-50L-95 55Z'}
          fill={props.hull || '#455972'}
          stroke={metal}
          strokeWidth="4"
        />
        <path d="M-48 40L0 67L48 40M-48 17L0 44L48 17" fill="none" stroke={accent} strokeWidth="9" />
      </g>
      {d.light && light}
      {d.bat && battery}
      {d.cam && <g transform={'translate(0 ' + (100 * d.z + 13) + ')'}>{camera}</g>}
    </g>
  );
  const detail =
    focus === 'CAMERA_GIMBAL'
      ? camera
      : focus === 'BATTERY'
        ? battery
        : focus === 'LED_KIT'
          ? light
          : rotor(1);
  return (
    <svg
      aria-hidden="true"
      viewBox="-220 -150 440 300"
      style={{
        display: 'block',
        width: '100%',
        height: focus ? 110 : 'clamp(145px, 18vw, 225px)',
        borderRadius: 12,
        background: 'radial-gradient(ellipse at center,#263c55,#0b1423 78%)',
      }}
    >
      <ellipse cy="103" rx="97" ry="9" opacity=".24" />
      {focus && focus !== 'FRAME' ? (
        <g transform={focus === 'MOTOR' ? 'scale(4)' : d.cam === 'HD' ? 'scale(1.8)' : 'scale(2.5)'}>
          {detail}
        </g>
      ) : (
        whole
      )}
    </svg>
  );
}
