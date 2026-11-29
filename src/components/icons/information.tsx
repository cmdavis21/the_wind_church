import * as React from 'react';
const Information: React.FC<React.SVGAttributes<unknown>> = (props) => (
  <svg
    width={props.width ?? '20px'}
    height={props.height ?? '20px'}
    className={props.className ?? ''}
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
    fill="none"
  >
    <circle cx={12} cy={12} r={10} stroke={props.fill ?? '#000000'} strokeWidth={2} />
    <path d="M12 7h.01" stroke={props.fill ?? '#000000'} strokeWidth={2} strokeLinecap="round" />
    <path
      d="M10 11h2v5m-2 0h4"
      stroke={props.fill ?? '#000000'}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
export default Information;
