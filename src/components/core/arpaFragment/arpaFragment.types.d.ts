import { ArpaNodeConfigType } from '../arpaNode/arpaNode.js';

export type ArpaFragmentConfigType = Omit<ArpaNodeConfigType, 'attr' | 'className' | 'id'> & {};
