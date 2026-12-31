import React from 'react';
import { ModalType, useModalStore } from '~/store/useModalStore';
import { useShallow } from 'zustand/react/shallow';
import { ModalNewService } from './modalsServices/newService/ModalNewService.view';
import { ModalNewClient } from './modalNewClient/ModalNewClient.view';
import { ModalSelectDateTime } from './modalSelectDateTime/ModalSelectDateTime.view';
import { ModalNewEmployee } from './modalNewEmployee/ModalNewEmployee.view';
import { ModalRecoverPassword } from './modalRecoverPassword/ModalRecoverPassword.view';

import { ModalAgendaFilter } from './modalAgendaFilter/ModalAgendaFilter.view';
import { ModalClientProfile } from './modalClientProfile/ModalClientProfile.view';

const MODAL_REGISTRY: Record<NonNullable<ModalType>, React.ElementType> = {
  SERVICE: ModalNewService,
  CLIENT: ModalNewClient,
  CLIENT_PROFILE: ModalClientProfile,
  FILTER: ModalAgendaFilter,
  SELECT_DATE_TIME: ModalSelectDateTime,
  EMPLOYEE: ModalNewEmployee,
  RECOVER_PASSWORD: ModalRecoverPassword,
};

export function GlobalModalManager() {
  const { activeModal, modalData } = useModalStore(
    useShallow((state) => ({
      activeModal: state.activeModal,
      modalData: state.modalData,
    }))
  );

  if (!activeModal) return null;

  const SpecificModalComponent = MODAL_REGISTRY[activeModal];

  return <SpecificModalComponent data={modalData} />;
}