// O Modalize real depende de gestos e animações nativas. Este substituto imita o que
// importa para os testes: só mostra o conteúdo depois de open(), guarda a função do botão
// voltar apenas na abertura (como o BackHandler do original), fecha com toque no fundo
// quando closeOnOverlayTap permite e avisa onClosed ao fechar.
const React = require('react');
const { Pressable, View } = require('react-native');

let onBack = null;

const Modalize = React.forwardRef((props, ref) => {
  const { HeaderComponent, FooterComponent, children, onClosed, onBackButtonPress, closeOnOverlayTap = true } = props;
  const [isOpen, setIsOpen] = React.useState(false);
  const close = () => {
    onBack = null;
    setIsOpen(false);
    onClosed?.();
  };
  React.useImperativeHandle(ref, () => ({
    open: () => {
      onBack = onBackButtonPress;
      setIsOpen(true);
    },
    close,
  }));
  if (!isOpen) return null;
  const overlay = React.createElement(Pressable, {
    testID: 'modalize-overlay',
    onPress: () => closeOnOverlayTap && close(),
  });
  return React.createElement(View, null, overlay, HeaderComponent, children, FooterComponent);
});
Modalize.displayName = 'Modalize';

module.exports = { Modalize, pressHardwareBack: () => onBack?.() };
