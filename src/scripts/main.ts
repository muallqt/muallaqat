// نقطة البداية: تربط كل أجزاء الصفحة بحالة الطلب.
import { setupBoardPicker } from './board-picker';
import { queryAll } from './dom';
import { setupGroupPanel } from './group-panel';
import { markLoadedImages } from './image-loading';
import { importReturnedDesign, inviteStorageKey, readPageInvite, setupInviteMode } from './invite';
import { setupIntro } from './intro';
import { setupLibraryTabs } from './library-tabs';
import { setupOrderDialog } from './order-dialog';
import { setupOrderPanel } from './order-panel';
import { setupOwnPhotos } from './own-photos';
import { setupPageActions } from './page-actions';
import { setupPhotoCards } from './photo-cards';
import { setupRevealPanels } from './reveal-panels';
import { setupSizeDialog } from './size-dialog';
import { createOrderStore } from './store';

const ORDER_STORAGE_KEY = 'muallaqat:order:v2';

export function startApp() {
  setupIntro();
  setupRevealPanels();
  markLoadedImages();

  const knownImageCodes = new Set(queryAll('[data-image-code]').map((card) => card.dataset.imageCode!));
  const invite = readPageInvite();
  const store = createOrderStore(invite ? inviteStorageKey(invite) : ORDER_STORAGE_KEY, knownImageCodes);

  setupLibraryTabs();
  setupPhotoCards(store);
  setupSizeDialog(store);
  setupBoardPicker(store);
  setupOwnPhotos(store);
  setupOrderPanel(store, invite);
  const orderDialog = setupOrderDialog(store, invite);
  setupPageActions(store, orderDialog);

  if (invite) {
    setupInviteMode(store, invite);
  } else {
    setupGroupPanel(store);
    importReturnedDesign(store, knownImageCodes);
  }

  store.refresh();
}
