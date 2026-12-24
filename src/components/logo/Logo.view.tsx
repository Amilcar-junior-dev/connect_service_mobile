import React from 'react';
import { useColorScheme } from 'nativewind';
import LogoConnect from '~/assets/svg/LogoConnect.svg';
import LogoConnectDark from '~/assets/svg/LogoConnectDark.svg';

interface LogoProps {
  width: number;
  height: number;
}

/** Logo com letras claras no tema escuro. */
export function Logo({ width, height }: LogoProps) {
  const { colorScheme } = useColorScheme();
  const Image = colorScheme === 'dark' ? LogoConnectDark : LogoConnect;
  return <Image width={width} height={height} />;
}
