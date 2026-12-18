import { expect, test, type APIRequestContext } from '@playwright/test';

/**
 * Recorridos E2E (CA-81) contra el servidor real (npm run test:e2e).
 * Antes de cada test la base se resetea y se siembra por GraphQL.
 */
async function graphql(request: APIRequestContext, query: string, variables: Record<string, unknown> = {}) {
  const r = await request.post('/graphql', { data: { query, variables } });
  const cuerpo = await r.json();
  expect(cuerpo.errors, JSON.stringify(cuerpo.errors)).toBeUndefined();
  return cuerpo.data;
}

test.beforeEach(async ({ request }) => {
  await graphql(request, 'mutation Resetear { resetear }');
  await graphql(request, 'mutation Sembrar { sembrar }');
});

test('CA-81.1: un cliente arma y envía un pedido', async ({ page }) => {
  await page.goto('/');

  const tarjeta = (nombre: string) => page.locator('.product-card', { hasText: nombre }).first();
  await tarjeta('Espresso Mediano Colombia').locator('.btn-agregar').click();
  await tarjeta('Espresso Mediano Colombia').locator('.btn-agregar').click();
  await page.locator('.btn-agregar').last().click();

  await page.fill('#pedido-mesa', '4');
  await page.fill('#pedido-cliente', 'Ana');
  await page.click('#form-pedido button[type=submit]');

  const aviso = page.locator('#pedido-feedback');
  await expect(aviso).toContainText(/Pedido #\d+ recibido/);
  await expect(aviso).toContainText('mesa 4');
  await expect(aviso).toContainText('$');
});

test('CA-81.2: la barista ve el pedido en la cola y lo pasa a LISTO', async ({ page, request }) => {
  const { productos } = await graphql(request, 'query Menu { productos { id nombre } }');
  const muffin = productos.find((p: { nombre: string }) => /muffin/i.test(p.nombre)) ?? productos[0];
  const { crearPedido } = await graphql(
    request,
    'mutation CrearPedido($input: NuevoPedidoInput!) { crearPedido(input: $input) { id } }',
    { input: { mesaId: 4, cliente: 'Ana', items: [{ productoId: muffin.id, cantidad: 2 }] } }
  );

  await page.goto('/admin.html');
  await page.fill('#login-usuario', 'barista');
  await page.fill('#login-password', 'cafe123');
  await page.click('#form-login button[type=submit]');
  await expect(page.locator('#vista-panel')).toBeVisible();

  await page.goto('/barra.html');
  const fila = page.locator('tr', { hasText: `${crearPedido.id}` }).filter({ hasText: muffin.nombre });
  await expect(fila).toContainText('2×');
  await expect(fila).toContainText('4');
  await expect(fila).toContainText('PENDIENTE');

  await fila.getByRole('button', { name: 'Pasar a preparación' }).click();
  await expect(fila).toContainText('EN_PREPARACION');
  await fila.getByRole('button', { name: 'Marcar listo' }).click();

  // LISTO sale de la cola de la barra; se confirma el estado con la API.
  const ESTADO = 'query P($id: ID!) { pedido(id: $id) { estado } }';
  await expect
    .poll(async () => (await graphql(request, ESTADO, { id: crearPedido.id })).pedido.estado)
    .toBe('LISTO');
});
