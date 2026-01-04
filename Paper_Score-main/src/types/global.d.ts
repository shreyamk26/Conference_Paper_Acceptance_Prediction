declare module '*.module.css' {
  const classes: { [key: string]: string };
  export default classes;
}

declare module '*.module.scss' {
  const classes: { [key: string]: string };
  export default classes;
}

// Ensure JSX namespace is available for React 17+ automatic runtime
declare namespace JSX {
  interface IntrinsicElements {
    [elemName: string]: any;
  }
}
