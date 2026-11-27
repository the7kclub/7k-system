import {z} from 'zod';
import {createFileRoute,redirect} from '@tanstack/react-router';
export const Route=createFileRoute('/races/')({
 validateSearch:z.object({view:z.enum(['calendar','list']).optional().catch(undefined),month:z.string().regex(/^(20\d{2}|2100)-(0[1-9]|1[0-2])$/).optional().catch(undefined),day:z.iso.date().optional().catch(undefined),race:z.coerce.number().int().positive().optional().catch(undefined),compare:z.string().regex(/^\d+(,\d+){0,3}$/).optional().catch(undefined),saved:z.literal('1').optional().catch(undefined)}),
 beforeLoad:({search})=>{const {month,...rest}=search;throw redirect({to:'/calendar',replace:true,search:{...rest,year:month?Number(month.slice(0,4)):undefined,month:month?Number(month.slice(5)):undefined}});},
});
