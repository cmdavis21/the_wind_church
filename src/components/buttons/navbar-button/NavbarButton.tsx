import cn from 'classnames';
import { Button } from 'flowbite-react';
import Link from 'next/link';

interface NavbarButtonProps {
  label: string;
  link: string;
  forMobile?: boolean;
  changeColor: boolean;
  onClick: () => void;
}

const NavbarButton: React.FC<NavbarButtonProps> = ({
  label,
  link,
  forMobile,
  changeColor,
  onClick,
}) => {
  return (
    <Link href={link}>
      <Button
        pill
        onClick={onClick}
        className="px-xs group"
        size={forMobile ? 'sm' : 'lg'}
        color={changeColor ? 'primary' : 'outline'}
      >
        <h5 className={cn('uppercase')}>{label}</h5>
      </Button>
    </Link>
  );
};

export default NavbarButton;
