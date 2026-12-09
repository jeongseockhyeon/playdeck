import { APP_NAME } from '@shared/constants/app';

export function App(): React.JSX.Element {
  return (
    <main>
      <h1>{APP_NAME}</h1>
      <p>Local-first PC game library launcher</p>
    </main>
  );
}

export default App;
