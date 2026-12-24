import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { TextInputComponent } from './CustomTextInput.view';

function PhoneField({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <TextInputComponent label="Telefone" testID="phone" maskType="phone" value={value} onChangeText={setValue} />;
}

describe('TextInputComponent com máscara de telefone', () => {
  it.each([
    ['+55 11 98888-7777', '(11) 98888-7777'],
    ['+55 (11) 98888-7777', '(11) 98888-7777'],
    ['5511988887777', '(11) 98888-7777'],
    ['+551133334444', '(11) 3333-4444'],
    ['11988887777', '(11) 98888-7777'],
    ['1133334444', '(11) 3333-4444'],
    ['55988887777', '(55) 98888-7777'],
    ['(55) 98888-77771', '(55) 98888-7777'],
    ['119', '(11) 9'],
  ])('[TDD-50] "%s" vira "%s"', async (typed, shown) => {
    await render(<PhoneField />);
    await fireEvent.changeText(screen.getByTestId('phone'), typed);
    expect(screen.getByTestId('phone').props.value).toBe(shown);
  });

  it('[TDD-50] mantém o fixo formatado ao abrir a edição', async () => {
    await render(<PhoneField initial="(11) 3333-4444" />);
    expect(screen.getByTestId('phone').props.value).toBe('(11) 3333-4444');
  });
});
