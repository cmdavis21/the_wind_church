import { useEffect } from 'react';

export const useScrollYShadows = (selector = '.y-scrollbox') => {
  useEffect(() => {
    const boxes = document.querySelectorAll<HTMLElement>(selector);

    const update = (el: HTMLElement) => {
      const maxScroll = el.scrollHeight - el.clientHeight;

      el.classList.toggle('has-bottom-shadow', el.scrollTop < maxScroll);
      el.classList.toggle('has-top-shadow', el.scrollTop > 0);
    };

    const attach = (el: HTMLElement) => {
      const handler = () => update(el);
      handler();
      el.addEventListener('scroll', handler);
      window.addEventListener('resize', handler);

      return () => {
        el.removeEventListener('scroll', handler);
        window.removeEventListener('resize', handler);
      };
    };

    const cleanups = Array.from(boxes).map(attach);

    return () => cleanups.forEach((cleanup) => cleanup());
  }, [selector]);
};

export const useScrollXShadows = (selector = '.x-scrollbox') => {
  useEffect(() => {
    const boxes = document.querySelectorAll<HTMLElement>(selector);

    const update = (el: HTMLElement) => {
      const maxScroll = el.scrollWidth - el.clientWidth;

      el.classList.toggle('has-left-shadow', el.scrollLeft > 0);
      el.classList.toggle('has-right-shadow', el.scrollLeft < maxScroll - 1);
    };

    const attach = (el: HTMLElement) => {
      const handler = () => update(el);

      handler();

      el.addEventListener('scroll', handler);
      window.addEventListener('resize', handler);

      return () => {
        el.removeEventListener('scroll', handler);
        window.removeEventListener('resize', handler);
      };
    };

    const cleanups = Array.from(boxes).map(attach);

    return () => cleanups.forEach((cleanup) => cleanup());
  }, [selector]);
};
