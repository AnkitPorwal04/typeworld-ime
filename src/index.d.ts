export type Scenario = {
  readonly id: string
  readonly updates: readonly string[]
  readonly confirm: 'during' | 'after' | 'none'
  /** Only for 'during'. Defaults to 229. Use 13 to isolate isComposing. */
  readonly confirmKeyCode?: 13 | 229
  readonly expected: string
}
export type Sample = Scenario & { readonly label: string, readonly lang: string }
export type ScenarioID = 'ja-webkit' | 'zh-pinyin' | 'ko-hangul' | 'vi-telex' | 'vi-vni' | 'fr-accent'
export type Field = HTMLInputElement | HTMLTextAreaElement
export type Trace = {
  id: string, expected: string, actual: string, changedAt: string | null
  events: Array<{ type: string, composing: boolean | null, code: number | null,
    prevented: boolean, value: string }>
}
export interface LocatorLike {
  evaluate(fn: (field: any, scenario: Scenario) => Trace, arg: Scenario): Promise<Trace>
  inputValue(): Promise<string>
  press(key: string): Promise<void>
}
export const scenarios: readonly Sample[]
export function getScenario(input: ScenarioID | Scenario): Scenario
export function shouldSubmit(event: Pick<KeyboardEvent, 'key' | 'isComposing' | 'keyCode'> &
  Partial<Pick<KeyboardEvent, 'repeat' | 'defaultPrevented' | 'altKey' | 'metaKey' | 'ctrlKey' | 'shiftKey'>>): boolean
export function replayInField(field: Field, scenario: ScenarioID | Scenario): Trace
export function replayIME(locator: Pick<LocatorLike, 'evaluate'>, scenario: ScenarioID | Scenario): Promise<Trace>
export function checkResult(trace: Trace, actual?: string): string[]
export function assertIME(locator: LocatorLike, scenario: ScenarioID | Scenario,
  readMessages: () => readonly string[] | Promise<readonly string[]>,
  options?: { settle?: () => void | Promise<void> }): Promise<Trace>
