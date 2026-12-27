import { type PortableTextComponents as PortableTextComponentsType } from '@portabletext/react';

export const PortableTextComponents: PortableTextComponentsType = {
  block: {
    normal: ({ children }) => (
      <p className="mb-4 last:mb-0 leading-[22px] xl:leading-[24px] font-normal text-[14px] xl:text-[16px]">
        {children}
      </p>
    ),
    h1: ({ children }) => (
      <h1 className="mb-6 leading-[32px] md:leading-[48px] font-light text-[32px] md:text-[40px] xl:text-[48px]">
        {children}
      </h1>
    ),
    h2: ({ children }) => (
      <h2 className="mb-5 leading-[28px] md:leading-[32px] xl:leading-[36px] font-light text-[28px] md:text-[32px] xl:text-[36px]">
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 className="mb-4 leading-[30px] md:leading-[32px] xl:leading-[36px] font-normal text-[22px] md:text-[24px] xl:text-[28px]">
        {children}
      </h3>
    ),
    h4: ({ children }) => (
      <h4 className="mb-3 leading-[26px] md:leading-[28px] xl:leading-[30px] font-normal text-[18px] md:text-[20px] xl:text-[22px]">
        {children}
      </h4>
    ),
    h5: ({ children }) => (
      <h5 className="mb-3 leading-[24px] xl:leading-[26px] font-normal text-[16px] xl:text-[18px]">
        {children}
      </h5>
    ),
    h6: ({ children }) => (
      <h6 className="mb-2 leading-[22px] xl:leading-[24px] font-bold text-[14px] xl:text-[16px]">
        {children}
      </h6>
    ),
    blockquote: ({ children }) => (
      <blockquote className="my-4 border-l-4 border-current pl-4 italic">{children}</blockquote>
    ),
  },

  list: {
    bullet: ({ children }) => <ul className="mb-4 list-disc space-y-2 pl-6">{children}</ul>,
    number: ({ children }) => <ol className="mb-4 list-decimal space-y-2 pl-6">{children}</ol>,
  },

  listItem: {
    bullet: ({ children }) => <li>{children}</li>,
    number: ({ children }) => <li>{children}</li>,
  },

  marks: {
    strong: ({ children }) => <strong className="font-bold">{children}</strong>,
    em: ({ children }) => <em className="italic">{children}</em>,
    underline: ({ children }) => <span className="underline">{children}</span>,
    'strike-through': ({ children }) => <del>{children}</del>,
    code: ({ children }) => (
      <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-sm text-gray-900">
        {children}
      </code>
    ),
    link: ({ children, value }) => (
      <a href={value?.href} className="link-style" target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ),
  },

  hardBreak: () => <br />,
};
