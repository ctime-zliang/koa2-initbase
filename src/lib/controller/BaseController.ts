import { TKoaContextExtend } from '../../types/services'
import { ServerResponse } from '../response/ServerResponse'

export abstract class BaseController {
	public abstract render(ctx: TKoaContextExtend, res: ServerResponse): Promise<any>
}
